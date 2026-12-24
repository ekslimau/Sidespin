#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! A YouTube / YouTube Music player: one native window, one WebView2 page.
//! Ctrl+1 opens YouTube, Ctrl+2 opens YouTube Music in the same page. Ctrl+D shares what plays on Discord.
//! The page has buttons and a settings panel for the same actions (ui.js).

mod player;
mod presence;
mod settings;
mod shields;
mod sponsor;
mod lyrics;
mod stats;
mod tray;
mod update;

use settings::Settings;
use std::cell::{Cell, RefCell};
use std::path::PathBuf;
use std::rc::Rc;
use std::sync::mpsc::Sender;
use std::time::{Duration, Instant};
use serde_json::{Value, json};
use tao::dpi::LogicalSize;
use tao::event::{Event, StartCause, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::platform::windows::{IconExtWindows, WindowBuilderExtWindows, WindowExtWindows};
use tao::window::{Fullscreen, Icon, Theme, Window, WindowBuilder};
use windows::Win32::Foundation::HWND;
use wry::{MemoryUsageLevel, NewWindowResponse, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows, WebViewExtWindows};

const APP_NAME: &str = "YouTube Player";
const WINDOW_CLASS: &str = "YouTubeRinganWindow";
const YOUTUBE: &str = "https://www.youtube.com/";
const MUSIC: &str = "https://music.youtube.com/";

/// How often to check whether a fullscreen game covers the window.
const COVER_POLL: Duration = Duration::from_secs(2);

/// One merged --disable-features: a second one would override the first.
/// The first three are wry's defaults; the spare renderer is an idle process this app never needs.
/// V8 then trades a little script speed for a smaller heap (about 100 MB less on a video page).
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,SpareRendererForSitePerProcess \
--js-flags=--optimize-for-size";

pub enum UserEvent {
    Open(&'static str),
    Navigate(String),
    Title(String),
    FullScreen(bool),
    ToggleDiscord,
    Page(String),
    Update(update::Release),
    Sponsor { video_id: String, segments: Option<Vec<sponsor::Segment>> },
    Lyrics { id: String, lrc: Option<String>, plain: Option<String> },
    TrayShow,
    TrayPlayPause,
    TrayQuit,
}

pub fn data_dir() -> PathBuf {
    let dir = std::env::var_os("YTRINGAN_DATA").map(PathBuf::from).unwrap_or_else(|| {
        std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir).join("YouTubeRingan")
    });
    let _ = std::fs::create_dir_all(&dir);
    dir
}

/// The site that was open last time; YouTube Music on the first run.
fn last_site() -> &'static str {
    match std::fs::read_to_string(data_dir().join("last-site")) {
        Ok(s) if s == YOUTUBE => YOUTUBE,
        _ => MUSIC,
    }
}

fn resume_path() -> PathBuf {
    data_dir().join("last-playback.json")
}

fn custom_bg_path() -> PathBuf {
    data_dir().join("custom-bg.txt")
}

fn valid_bg_data_url(s: &str) -> bool {
    const MAX_LEN: usize = 2 * 1024 * 1024;
    if s.len() > MAX_LEN {
        return false;
    }
    let Some(rest) = s
        .strip_prefix("data:image/webp;base64,")
        .or_else(|| s.strip_prefix("data:image/jpeg;base64,"))
        .or_else(|| s.strip_prefix("data:image/png;base64,"))
    else {
        return false;
    };
    !rest.is_empty() && rest.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'='))
}

fn load_custom_bg() -> Option<String> {
    let data = std::fs::read_to_string(custom_bg_path()).ok()?;
    valid_bg_data_url(&data).then_some(data)
}

fn send_custom_bg(webview: &WebView, bg: Option<&str>) {
    let arg = bg.and_then(|s| serde_json::to_string(s).ok()).unwrap_or_else(|| "null".into());
    let _ = webview.evaluate_script(&format!("window.__ytrCustomBg?.({arg})"));
}

/// Validates and builds the startup URL from saved playback state, falling back to `last_site()`.
fn startup_url() -> String {
    if let Some(v) = std::fs::read_to_string(resume_path()).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()) {
        if let Some(url) = build_resume_url(v["url"].as_str().unwrap_or(""), v["pos"].as_u64().unwrap_or(0)) {
            return url;
        }
    }
    last_site().to_string()
}

fn build_resume_url(url: &str, pos: u64) -> Option<String> {
    let rest = url.strip_prefix("https://www.youtube.com").or_else(|| url.strip_prefix("https://music.youtube.com"))?;
    let origin = &url[..url.len() - rest.len()];
    let (path, query) = match rest.split_once('#').map_or(rest, |(before, _)| before).split_once('?') {
        Some((p, q)) => (p, Some(q)),
        None => (rest, None),
    };
    if path == "/" || path.is_empty() {
        return Some(format!("{origin}/"));
    }
    if path == "/watch" {
        let mut params: Vec<String> = query
            .unwrap_or("")
            .split('&')
            .filter(|kv| !kv.is_empty() && !kv.starts_with("t=") && !kv.starts_with("ytr_t="))
            .map(str::to_string)
            .collect();
        if !params.iter().any(|kv| kv.starts_with("v=") && kv.len() > 2) {
            return None;
        }
        if (5..86400).contains(&pos) {
            params.push(format!("t={pos}"));
        }
        return Some(format!("{origin}/watch?{}", params.join("&")));
    }
    if path.starts_with("/shorts/") && path.len() > "/shorts/".len() {
        return Some(format!("{origin}{path}"));
    }
    None
}

fn save_resume(v: &Value) {
    let Some(url) = v["url"].as_str() else { return };
    let pos = v["pos"].as_u64().unwrap_or(0).min(86400);
    if let Some(clean) = build_resume_url(url, pos) {
        let site = if clean.starts_with(YOUTUBE) { YOUTUBE } else { MUSIC };
        let _ = std::fs::write(data_dir().join("last-site"), site);
        let _ = std::fs::write(resume_path(), json!({ "url": clean, "pos": pos }).to_string());
    }
}

fn open(url: &str, webview: &WebView) {
    let _ = std::fs::write(data_dir().join("last-site"), url);
    let _ = std::fs::write(resume_path(), json!({ "url": url, "pos": 0 }).to_string());
    let _ = webview.load_url(url);
}

fn set_theme(window: &Window, webview: &WebView, theme: &str) {
    let (bar, page) = match theme {
        "dark" => (Some(Theme::Dark), wry::Theme::Dark),
        "light" => (Some(Theme::Light), wry::Theme::Light),
        _ => (None, wry::Theme::Auto),
    };
    window.set_theme(bar);
    let _ = webview.set_theme(page);
}

/// Applies and saves a change, then tells the page the settings that are now in force.
fn change(
    settings: &RefCell<Settings>,
    change: &Value,
    window: &Window,
    webview: &WebView,
    discord: &mut Option<Sender<Option<Value>>>,
) {
    let mut s = settings.borrow_mut();
    let before = s.clone();
    s.change(change);
    if *s != before {
        s.save();
    }
    if s.theme != before.theme {
        set_theme(window, webview, &s.theme);
    }
    if s.discord != before.discord {
        // Dropping the sender ends the thread, which closes the pipe and clears the status.
        *discord = s.discord.then(presence::start);
        let _ = webview.evaluate_script("window.__ytrReport?.()");
    }
    let payload = s.to_json();
    let _ = webview.evaluate_script(&format!("window.__ytrSettings?.({payload});window.__ytrPageSettings?.({payload})"));
}

fn main() {
    // Isolated test profiles use their own window class so they do not focus a live player.
    let window_class = if std::env::var_os("YTRINGAN_DATA").is_some() {
        "YouTubeRinganTestWindow"
    } else {
        if player::focus_running_instance(WINDOW_CLASS) {
            return;
        }
        WINDOW_CLASS
    };

    let settings = Rc::new(RefCell::new(Settings::load()));
    // True while the settings panel records a new shortcut.
    let recording = Rc::new(Cell::new(false));

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let window = WindowBuilder::new()
        .with_title(APP_NAME)
        .with_window_classname(window_class)
        .with_inner_size(LogicalSize::new(1180.0, 760.0))
        .with_min_inner_size(LogicalSize::new(480.0, 360.0))
        .with_window_icon(Icon::from_resource(1, None).ok())
        .build(&event_loop)
        .expect("failed to create window");
    let hwnd = HWND(window.hwnd() as *mut _);

    let (p_title, p_new, p_page, event_loop_proxy) = (
        event_loop.create_proxy(),
        event_loop.create_proxy(),
        event_loop.create_proxy(),
        event_loop.create_proxy(),
    );
    let mut context = WebContext::new(Some(data_dir().join("profile")));
    let webview = WebViewBuilder::new_with_web_context(&mut context)
        .with_background_color((15, 15, 15, 255))
        .with_devtools(cfg!(debug_assertions))
        .with_additional_browser_args(BROWSER_ARGS)
        .with_initialization_script_for_main_only(include_str!("page.js"), true)
        .with_initialization_script_for_main_only(include_str!("spotify.js"), true)
        .with_initialization_script_for_main_only(include_str!("fonts.js"), true)
        .with_initialization_script_for_main_only(include_str!("store.js"), true)
        .with_initialization_script_for_main_only(include_str!("youtube.js"), true)
        .with_initialization_script_for_main_only(include_str!("home.js"), true)
        .with_initialization_script_for_main_only(include_str!("lyrics.js"), true)
        .with_initialization_script_for_main_only(include_str!("autoplay.js"), true)
        .with_initialization_script_for_main_only(include_str!("comments.js"), true)
        .with_initialization_script_for_main_only(include_str!("ui.js"), true)
        .with_initialization_script_for_main_only(shields::page_script(), true)
        .with_document_title_changed_handler(move |t| {
            let _ = p_title.send_event(UserEvent::Title(t));
        })
        .with_ipc_handler(move |req| {
            if req.uri().host().is_some_and(|h| h.ends_with(".youtube.com")) {
                let _ = p_page.send_event(UserEvent::Page(req.into_body()));
            }
        })
        .with_navigation_handler(|url| {
            let inside = player::belongs_in_app(&url);
            if !inside {
                player::open_external(&url);
            }
            inside
        })
        .with_new_window_req_handler(move |url, _| {
            if player::belongs_in_app(&url) {
                let _ = p_new.send_event(UserEvent::Navigate(url));
            } else {
                player::open_external(&url);
            }
            NewWindowResponse::Deny
        })
        .build(&window)
        .expect("failed to start WebView2");
    if let Err(e) = player::attach(&webview.webview(), &webview.controller(), &webview.environment(), event_loop.create_proxy(), settings.clone(), recording.clone()) {
        eprintln!("could not attach WebView2 handlers: {e}");
    }
    set_theme(&window, &webview, &settings.borrow().theme);
    // Loaded only now, so the ad-host filter is in place before the first request.
    let _ = webview.load_url(&startup_url());

    let mut discord = settings.borrow().discord.then(presence::start);
    let mut stats = stats::Stats::load();
    let mut latest_update: Option<Value> = None;
    update::check_async(event_loop.create_proxy());
    let mut tray_icon = if std::env::var_os("YTRINGAN_DATA").is_none() {
        tray::Tray::new(hwnd, event_loop.create_proxy(), APP_NAME)
    } else {
        None
    };

    let mut hidden = false;
    let mut in_tray = false;
    let mut covered_polls = 0;
    let mut next_poll = Instant::now() + COVER_POLL;

    event_loop.run(move |event, _, control_flow| {
        let check = matches!(event, Event::NewEvents(StartCause::ResumeTimeReached { .. }));
        match event {
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                if settings.borrow().close_to_tray && tray_icon.is_some() {
                    in_tray = true;
                    window.set_visible(false);
                    if !hidden && webview.set_visible(false).is_ok() {
                        hidden = true;
                        let _ = webview.set_memory_usage_level(MemoryUsageLevel::Low);
                    }
                    return;
                }
                tray_icon = None;
                stats.flush(stats::now_unix());
                *control_flow = ControlFlow::Exit;
                return;
            }
            // Check right after this event, not inside it: WebView2 rejects calls made while Windows
            // is delivering a message sent by another process.
            Event::WindowEvent { event: WindowEvent::Focused(_) | WindowEvent::Resized(_), .. } => next_poll = Instant::now(),
            Event::UserEvent(UserEvent::Open(url)) => {
                recording.set(false);
                open(url, &webview);
            }
            Event::UserEvent(UserEvent::Navigate(url)) => {
                let _ = webview.load_url(&url);
            }
            Event::UserEvent(UserEvent::Title(t)) => {
                window.set_title(&if t.is_empty() { APP_NAME.to_string() } else { format!("{t} - {APP_NAME}") });
            }
            Event::UserEvent(UserEvent::ToggleDiscord) => {
                let on = !settings.borrow().discord;
                change(&settings, &json!({ "discord": on }), &window, &webview, &mut discord);
                window.set_title(&format!("Discord status {} - {APP_NAME}", if on { "on" } else { "off" }));
            }
            Event::UserEvent(UserEvent::Page(message)) => {
                let m: Value = serde_json::from_str(&message).unwrap_or_default();
                if let Some(playing) = m.get("playing") {
                    stats.on_report(playing, settings.borrow().stats_enabled, stats::now_unix());
                    if let Some(tx) = &discord {
                        let _ = tx.send(presence::activity(playing));
                    }
                }
                if m.get("getStats").is_some() {
                    let summary = stats.summary_json(stats::now_unix());
                    let _ = webview.evaluate_script(&format!("window.__ytrStats?.({summary})"));
                }
                if m.get("clearStats").is_some() {
                    stats.clear();
                    let summary = stats.summary_json(stats::now_unix());
                    let _ = webview.evaluate_script(&format!("window.__ytrStats?.({summary})"));
                }
                if let Some(on) = m["recording"].as_bool() {
                    recording.set(on);
                }
                match m["open"].as_str() {
                    Some("youtube") => open(YOUTUBE, &webview),
                    Some("music") => open(MUSIC, &webview),
                    _ => {}
                }
                if let Some(vid) = m["sponsor"].as_str() {
                    if settings.borrow().sponsor_block {
                        sponsor::lookup_async(vid.to_string(), event_loop_proxy.clone());
                    }
                }
                if m["lyrics"].is_object() && settings.borrow().synced_lyrics {
                    lyrics::lookup_async(&m["lyrics"], event_loop_proxy.clone());
                }
                if m.get("tick").is_some() {
                    stats.settle_active(stats::now_unix());
                }
                if let Some(resume) = m.get("resume") {
                    save_resume(resume);
                }
                if let Some(bg_val) = m.get("customBg") {
                    if let Some(data_url) = bg_val.as_str().filter(|s| valid_bg_data_url(s)) {
                        let _ = std::fs::write(custom_bg_path(), data_url);
                        send_custom_bg(&webview, Some(data_url));
                    } else if bg_val.is_null() {
                        let _ = std::fs::remove_file(custom_bg_path());
                        send_custom_bg(&webview, None);
                    }
                }
                if let Some(url) = m["openUpdate"].as_str().filter(|u| update::is_valid_release_url(u)) {
                    player::open_external(url);
                }
                if m.get("settings").is_some() || m.get("set").is_some() {
                    change(&settings, &m["set"], &window, &webview, &mut discord);
                    if !settings.borrow().stats_enabled {
                        stats.pause(stats::now_unix());
                    }
                    if m.get("settings").is_some() {
                        send_custom_bg(&webview, load_custom_bg().as_deref());
                    }
                    if let Some(info) = &latest_update {
                        let _ = webview.evaluate_script(&format!("window.__ytrUpdate?.({info})"));
                    }
                }
            }
            Event::UserEvent(UserEvent::Update(rel)) => {
                let info = json!({ "version": rel.version, "url": rel.url });
                let _ = webview.evaluate_script(&format!("window.__ytrUpdate?.({info})"));
                latest_update = Some(info);
            }
            Event::UserEvent(UserEvent::Sponsor { video_id, segments }) => {
                if let (Ok(id_json), Ok(segs_json)) = (serde_json::to_string(&video_id), serde_json::to_string(&segments)) {
                    let _ = webview.evaluate_script(&format!("window.__ytrSponsor?.({id_json},{segs_json})"));
                }
            }
            Event::UserEvent(UserEvent::Lyrics { id, lrc, plain }) => {
                let _ = webview.evaluate_script(&format!("window.__ytrLyrics?.({},{},{})", json!(id), json!(lrc), json!(plain)));
            }
            Event::UserEvent(UserEvent::TrayShow) => {
                in_tray = false;
                window.set_visible(true);
                window.set_minimized(false);
                window.set_focus();
                next_poll = Instant::now();
            }
            Event::UserEvent(UserEvent::TrayPlayPause) => {
                let _ = webview.evaluate_script(
                    "(() => { const v = document.querySelector('#movie_player video, video'); if (v) v.paused ? v.play() : v.pause(); })()",
                );
            }
            Event::UserEvent(UserEvent::TrayQuit) => {
                tray_icon = None;
                stats.flush(stats::now_unix());
                *control_flow = ControlFlow::Exit;
                return;
            }
            Event::UserEvent(UserEvent::FullScreen(on)) => {
                window.set_fullscreen(on.then_some(Fullscreen::Borderless(None)));
            }
            _ => {}
        }

        if check {
            if in_tray && player::is_window_visible(hwnd) {
                in_tray = false;
            }
            // Two polls in a row, so a fullscreen flash does not blank the page.
            covered_polls = if !in_tray && player::covered_by_fullscreen(hwnd) { covered_polls + 1 } else { 0 };
            let hide = in_tray || window.is_minimized() || covered_polls >= 2;
            // An invisible page is not drawn, but its audio keeps playing. A failure is retried on the next poll.
            // The video quality stays as it is: changing it empties the player and cuts the sound for about half a second.
            if hide != hidden && webview.set_visible(!hide).is_ok() {
                hidden = hide;
                let _ = webview.set_memory_usage_level(if hide { MemoryUsageLevel::Low } else { MemoryUsageLevel::Normal });
            }
            next_poll = Instant::now() + COVER_POLL;
        }
        *control_flow = ControlFlow::WaitUntil(next_poll);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resume_url_sanitizes_and_sets_position() {
        assert_eq!(
            build_resume_url("https://music.youtube.com/watch?v=abc123&list=RD1&t=12", 95).as_deref(),
            Some("https://music.youtube.com/watch?v=abc123&list=RD1&t=95")
        );
        assert_eq!(
            build_resume_url("https://www.youtube.com/watch?v=abc123&t=40", 2).as_deref(),
            Some("https://www.youtube.com/watch?v=abc123")
        );
        assert_eq!(
            build_resume_url("https://www.youtube.com/shorts/xyz999", 10).as_deref(),
            Some("https://www.youtube.com/shorts/xyz999")
        );
        assert!(build_resume_url("https://evil.example/watch?v=abc", 10).is_none());
        assert!(build_resume_url("https://www.youtube.com/watch", 10).is_none());
    }

    #[test]
    fn custom_bg_accepts_only_clean_base64_images() {
        assert!(valid_bg_data_url("data:image/webp;base64,UklGRh4AAABXRUJQ"));
        assert!(valid_bg_data_url("data:image/png;base64,iVBORw0KGgo="));
        assert!(!valid_bg_data_url("data:image/svg+xml;base64,PHN2Zz4="));
        assert!(!valid_bg_data_url("data:image/png;base64,abc);background:red"));
        assert!(!valid_bg_data_url("https://example.com/a.jpg"));
    }
}
