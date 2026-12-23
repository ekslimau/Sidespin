//! Win32 and WebView2 pieces: ad-host blocking, shortcuts, link policy, game detection.

use crate::settings::{Key, Settings};
use crate::{MUSIC, UserEvent, YOUTUBE};
use std::cell::{Cell, RefCell};
use std::rc::Rc;
use tao::event_loop::EventLoopProxy;
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::*;
use windows::Win32::Foundation::{HWND, RECT};
use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL, VK_MENU, VK_SHIFT};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowW, GWL_EXSTYLE, GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect, IsIconic,
    IsWindowVisible, SW_RESTORE, SW_SHOW, SW_SHOWNORMAL, SetForegroundWindow, ShowWindow, WS_EX_LAYERED,
};
use windows::core::{BOOL, HSTRING, Interface, w};

/// Ad and tracking hosts YouTube talks to. Only these requests are routed through this
/// process; video and page traffic never leaves the browser's own network path.
const AD_HOSTS: [&str; 6] = [
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagservices.com",
    "googletagmanager.com",
    "google-analytics.com",
];

pub fn attach(
    core: &ICoreWebView2,
    controller: &ICoreWebView2Controller,
    env: &ICoreWebView2Environment,
    proxy: EventLoopProxy<UserEvent>,
    settings: Rc<RefCell<Settings>>,
    recording: Rc<Cell<bool>>,
) -> windows::core::Result<()> {
    let mut token = 0i64;
    unsafe {
        for host in AD_HOSTS {
            for pattern in [format!("*://{host}/*"), format!("*://*.{host}/*")] {
                let pattern = HSTRING::from(pattern);
                match core.cast::<ICoreWebView2_22>() {
                    Ok(w22) => w22.AddWebResourceRequestedFilterWithRequestSourceKinds(
                        &pattern,
                        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                        COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
                    )?,
                    Err(_) => core.AddWebResourceRequestedFilter(&pattern, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)?,
                }
            }
        }
        let env = env.clone();
        core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let blocked = env.CreateWebResourceResponse(None, 403, &HSTRING::from("Blocked"), &HSTRING::new())?;
                args.SetResponse(&blocked)
            })),
            &mut token,
        )?;

        let p = proxy.clone();
        core.add_ContainsFullScreenElementChanged(
            &ContainsFullScreenElementChangedEventHandler::create(Box::new(move |sender, _| {
                if let Some(core) = sender {
                    let mut on = BOOL(0);
                    core.ContainsFullScreenElement(&mut on)?;
                    let _ = p.send_event(UserEvent::FullScreen(on.as_bool()));
                }
                Ok(())
            })),
            &mut token,
        )?;

        controller.add_AcceleratorKeyPressed(
            &AcceleratorKeyPressedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let mut kind = COREWEBVIEW2_KEY_EVENT_KIND::default();
                args.KeyEventKind(&mut kind)?;
                let down = |k: u16| GetKeyState(k as i32) < 0;
                if kind != COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN && kind != COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN || recording.get() {
                    return Ok(());
                }
                let mut vk = 0u32;
                args.VirtualKey(&mut vk)?;
                let key = Key::new(down(VK_CONTROL.0), down(VK_MENU.0), down(VK_SHIFT.0), vk);
                // Same order as settings::ACTIONS.
                let event = match settings.borrow().keys.iter().position(|k| *k == key) {
                    Some(0) => UserEvent::Open(YOUTUBE),
                    Some(1) => UserEvent::Open(MUSIC),
                    Some(2) => UserEvent::ToggleDiscord,
                    _ => return Ok(()),
                };
                args.SetHandled(true)?;
                let mut status = COREWEBVIEW2_PHYSICAL_KEY_STATUS::default();
                args.PhysicalKeyStatus(&mut status)?;
                if !status.WasKeyDown.as_bool() {
                    let _ = proxy.send_event(event);
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}

// ---------------------------------------------------------------- links

/// YouTube itself and Google's sign-in pages stay in the app; everything else goes to the
/// default browser, including YouTube's own "leaving YouTube" redirector.
pub fn belongs_in_app(url: &str) -> bool {
    if url == "about:blank" {
        return true;
    }
    let Some(rest) = url.strip_prefix("https://").or_else(|| url.strip_prefix("http://")) else { return false };
    let authority = rest.split(['/', '?', '#', '\\']).next().unwrap_or("");
    let host = authority.rsplit('@').next().unwrap_or("").split(':').next().unwrap_or("").to_ascii_lowercase();
    if host == "youtube.com" || host.ends_with(".youtube.com") {
        return !rest[authority.len()..].starts_with("/redirect?");
    }
    matches!(host.as_str(), "youtu.be" | "myaccount.google.com" | "gds.google.com" | "consent.google.com")
        || host.strip_prefix("accounts.google.").is_some_and(is_google_tld)
}

/// "com", "de", "co.id", "com.sg": the endings Google uses for its country sign-in hosts.
fn is_google_tld(tld: &str) -> bool {
    let cc = |s: &str| s.len() == 2 && s.bytes().all(|b| b.is_ascii_lowercase());
    tld == "com" || cc(tld) || tld.strip_prefix("co.").or_else(|| tld.strip_prefix("com.")).is_some_and(cc)
}

pub fn open_external(url: &str) {
    // Web links only: a page must not be able to launch other registered protocols.
    if url.starts_with("https://") || url.starts_with("http://") {
        unsafe {
            ShellExecuteW(None, w!("open"), &HSTRING::from(url), None, None, SW_SHOWNORMAL);
        }
    }
}

// ---------------------------------------------------------------- windows

/// Brings an already open player to the front, including one hidden in the tray. Returns false if there is none.
pub fn focus_running_instance(class: &str) -> bool {
    unsafe {
        let Ok(hwnd) = FindWindowW(&HSTRING::from(class), None) else { return false };
        if !IsWindowVisible(hwnd).as_bool() {
            let _ = ShowWindow(hwnd, SW_SHOW);
        }
        if IsIconic(hwnd).as_bool() {
            let _ = ShowWindow(hwnd, SW_RESTORE);
        }
        let _ = SetForegroundWindow(hwnd);
        true
    }
}

pub fn is_window_visible(hwnd: HWND) -> bool {
    unsafe { IsWindowVisible(hwnd).as_bool() }
}

/// True when another program's fullscreen window is in front, on the same monitor as `own`.
/// Only reads window geometry; the other process is never opened or touched.
pub fn covered_by_fullscreen(own: HWND) -> bool {
    unsafe {
        let front = GetForegroundWindow();
        if front.is_invalid() || front == own {
            return false;
        }
        // Screenshot tools and overlays are layered: the player is still visible behind them.
        if GetWindowLongW(front, GWL_EXSTYLE) as u32 & WS_EX_LAYERED.0 != 0 {
            return false;
        }
        let mut class = [0u16; 32];
        let n = GetClassNameW(front, &mut class) as usize;
        if matches!(String::from_utf16_lossy(&class[..n]).as_str(), "Progman" | "WorkerW") {
            return false; // the desktop
        }
        let monitor = MonitorFromWindow(front, MONITOR_DEFAULTTONEAREST);
        if monitor != MonitorFromWindow(own, MONITOR_DEFAULTTONEAREST) {
            return false;
        }
        let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
        let mut rect = RECT::default();
        GetMonitorInfoW(monitor, &mut info).as_bool() && GetWindowRect(front, &mut rect).is_ok() && covers(&rect, &info.rcMonitor)
    }
}

fn covers(window: &RECT, monitor: &RECT) -> bool {
    window.left <= monitor.left && window.top <= monitor.top && window.right >= monitor.right && window.bottom >= monitor.bottom
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn link_policy() {
        for inside in [
            "https://www.youtube.com/watch?v=x",
            "https://music.youtube.com/",
            "https://accounts.youtube.com/accounts/SetSID",
            "https://accounts.google.com/ServiceLogin",
            "https://accounts.google.co.id/accounts/SetSID",
            "https://youtu.be/abc",
        ] {
            assert!(belongs_in_app(inside), "{inside}");
        }
        for outside in [
            "https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com",
            "https://example.com/",
            "https://notyoutube.com/",
            "https://youtube.com.evil.com/",
            "https://youtube.com@evil.com/",
            "https://evil.com\\.youtube.com/",
            "https://accounts.google.evil.com/",
            "file:///C:/Windows/notepad.exe",
        ] {
            assert!(!belongs_in_app(outside), "{outside}");
        }
    }

    #[test]
    fn fullscreen_geometry() {
        let r = |left, top, right, bottom| RECT { left, top, right, bottom };
        let monitor = r(0, 0, 1920, 1080);
        assert!(covers(&r(0, 0, 1920, 1080), &monitor));
        assert!(!covers(&r(-8, -8, 1928, 1040), &monitor), "maximized above the taskbar");
    }
}
