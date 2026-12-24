//! The Android app: one system WebView with the same ad rules as the Windows player.
//! Playback in the background and its notification live in PlayerService.kt.
#![cfg(target_os = "android")]

#[path = "../../src/links.rs"]
mod links;
#[path = "../../src/shields.rs"]
mod shields;

use serde_json::{Value, json};
use std::io::Write;
use std::path::PathBuf;
use tao::event::Event;
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::{NewWindowResponse, WebViewBuilder, WebViewExtAndroid};

const MUSIC: &str = "https://music.youtube.com/";

enum UserEvent {
    External(String),
    Navigate(String),
}

/// MainActivity sets this to the app's private folder before the library starts.
fn data_dir() -> PathBuf {
    std::env::var_os("YTRINGAN_DATA").map(PathBuf::from).expect("MainActivity sets YTRINGAN_DATA")
}

fn resume_path() -> PathBuf {
    data_dir().join("last-playback.json")
}

fn startup_url() -> String {
    std::fs::read_to_string(resume_path())
        .ok()
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .and_then(|v| links::build_resume_url(v["url"].as_str()?, v["pos"].as_u64().unwrap_or(0)))
        .unwrap_or_else(|| MUSIC.to_string())
}

fn save_resume(message: &str) {
    let v: Value = serde_json::from_str(message).unwrap_or_default();
    let r = &v["resume"];
    if let Some(url) = r["url"].as_str().and_then(|u| links::build_resume_url(u, 0)) {
        let _ = std::fs::write(resume_path(), json!({ "url": url, "pos": r["pos"].as_u64().unwrap_or(0) }).to_string());
    }
}

/// A line in the log the user can copy from the app.
fn log(line: &str) {
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(data_dir().join("log.txt")) {
        let _ = writeln!(f, "rust: {line}");
    }
}

fn start() {
    std::panic::set_hook(Box::new(|info| log(&format!("panic: {info}"))));

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let window = WindowBuilder::new().build(&event_loop).expect("failed to create window");
    let shields = shields::page_script();
    log(&format!("ad script: {} KB", shields.len() / 1024));

    let (p_nav, p_new) = (event_loop.create_proxy(), event_loop.create_proxy());
    let webview = WebViewBuilder::new()
        .with_background_color((15, 15, 15, 255))
        .with_devtools(cfg!(debug_assertions))
        .with_initialization_script_for_main_only(include_str!("player.js"), true)
        .with_initialization_script_for_main_only(shields, true)
        .with_ipc_handler(|req| {
            if req.uri().host().is_some_and(|h| h.ends_with(".youtube.com")) {
                save_resume(req.body());
            }
        })
        .with_navigation_handler(move |url| {
            let inside = links::belongs_in_app(&url);
            if !inside {
                let _ = p_nav.send_event(UserEvent::External(url));
            }
            inside
        })
        .with_new_window_req_handler(move |url, _| {
            let _ = p_new.send_event(if links::belongs_in_app(&url) { UserEvent::Navigate(url) } else { UserEvent::External(url) });
            NewWindowResponse::Deny
        })
        .with_url(startup_url())
        .build(&window)
        .expect("failed to start WebView");

    event_loop.run(move |event, _, control_flow| {
        let _keep = &window;
        *control_flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(UserEvent::Navigate(url)) => {
                let _ = webview.load_url(&url);
            }
            Event::UserEvent(UserEvent::External(url)) => webview.handle().exec(move |env, activity, _| {
                if let Ok(url) = env.new_string(url) {
                    let _ = env.call_method(activity, "openExternal", "(Ljava/lang/String;)V", &[(&url).into()]);
                }
            }),
            _ => {}
        }
    });
}

/// Never called: the macros export the functions Kotlin looks up, and only expand inside a body.
#[allow(dead_code)]
fn exports() {
    tao::android_binding!(dev_ytplayer, app, Rust, wry::android_setup, start);
    wry::android_binding!(dev_ytplayer, app);
}
