//! Windows system tray icon: keeps music running in the background when the window closes.

use crate::UserEvent;
use std::ffi::c_void;
use tao::event_loop::EventLoopProxy;
use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::UI::Shell::{
    NIF_ICON, NIF_MESSAGE, NIF_TIP, NIM_ADD, NIM_DELETE, NOTIFYICONDATAW, Shell_NotifyIconW,
};
use windows::Win32::UI::WindowsAndMessaging::{
    AppendMenuW, CreatePopupMenu, CreateWindowExW, DefWindowProcW, DestroyMenu, DestroyWindow,
    GWLP_USERDATA, GetCursorPos, GetWindowLongPtrW, HICON, HWND_MESSAGE, ICON_BIG, ICON_SMALL,
    IDI_APPLICATION, LoadIconW, MF_SEPARATOR, MF_STRING, PostMessageW, RegisterClassW,
    RegisterWindowMessageW, SendMessageW, SetForegroundWindow, SetWindowLongPtrW, TPM_BOTTOMALIGN,
    TPM_RETURNCMD, TPM_RIGHTBUTTON, TrackPopupMenu, WM_APP, WM_CONTEXTMENU, WM_GETICON,
    WM_LBUTTONDBLCLK, WM_LBUTTONUP, WM_NULL, WM_RBUTTONUP, WINDOW_EX_STYLE, WINDOW_STYLE,
    WNDCLASSW,
};
use windows::core::{PCWSTR, w};

const WM_TRAY: u32 = WM_APP + 1;
const TRAY_UID: u32 = 1;
const ID_SHOW: usize = 1;
const ID_PLAY_PAUSE: usize = 2;
const ID_QUIT: usize = 3;

struct TrayState {
    proxy: EventLoopProxy<UserEvent>,
    taskbar_created: u32,
    nid: NOTIFYICONDATAW,
}

pub struct Tray {
    hwnd: HWND,
    state: *mut TrayState,
}

impl Tray {
    pub fn new(main_hwnd: HWND, proxy: EventLoopProxy<UserEvent>, tooltip: &str) -> Option<Self> {
        unsafe {
            let class_name = w!("YouTubeRinganTrayHost");
            let wc = WNDCLASSW {
                lpfnWndProc: Some(wnd_proc),
                hInstance: HINSTANCE::default(),
                lpszClassName: class_name,
                ..Default::default()
            };
            let _ = RegisterClassW(&wc);

            let hwnd = CreateWindowExW(
                WINDOW_EX_STYLE(0),
                class_name,
                w!(""),
                WINDOW_STYLE(0),
                0,
                0,
                0,
                0,
                Some(HWND_MESSAGE),
                None,
                None,
                None,
            )
            .ok()?;

            let icon = window_icon(main_hwnd);
            let mut nid = NOTIFYICONDATAW {
                cbSize: size_of::<NOTIFYICONDATAW>() as u32,
                hWnd: hwnd,
                uID: TRAY_UID,
                uFlags: NIF_MESSAGE | NIF_ICON | NIF_TIP,
                uCallbackMessage: WM_TRAY,
                hIcon: icon,
                ..Default::default()
            };
            write_tip(&mut nid.szTip, tooltip);

            let taskbar_created = RegisterWindowMessageW(w!("TaskbarCreated"));
            let state = Box::into_raw(Box::new(TrayState { proxy, taskbar_created, nid }));
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, state as isize);

            if !Shell_NotifyIconW(NIM_ADD, &(*state).nid).as_bool() {
                SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
                drop(Box::from_raw(state));
                let _ = DestroyWindow(hwnd);
                return None;
            }
            Some(Tray { hwnd, state })
        }
    }
}

impl Drop for Tray {
    fn drop(&mut self) {
        unsafe {
            if !self.state.is_null() {
                let _ = Shell_NotifyIconW(NIM_DELETE, &(*self.state).nid);
                SetWindowLongPtrW(self.hwnd, GWLP_USERDATA, 0);
                drop(Box::from_raw(self.state));
                self.state = std::ptr::null_mut();
            }
            let _ = DestroyWindow(self.hwnd);
        }
    }
}

unsafe fn window_icon(main_hwnd: HWND) -> HICON {
    unsafe {
        for kind in [ICON_SMALL, ICON_BIG] {
            let res = SendMessageW(main_hwnd, WM_GETICON, Some(WPARAM(kind as usize)), Some(LPARAM(0)));
            if res.0 != 0 {
                return HICON(res.0 as *mut c_void);
            }
        }
        LoadIconW(None, IDI_APPLICATION).unwrap_or_default()
    }
}

fn write_tip(dst: &mut [u16; 128], text: &str) {
    for (slot, ch) in dst.iter_mut().take(127).zip(text.encode_utf16()) {
        *slot = ch;
    }
}

unsafe fn show_menu(hwnd: HWND, proxy: &EventLoopProxy<UserEvent>) {
    unsafe {
        let Ok(menu) = CreatePopupMenu() else { return };
        let _ = AppendMenuW(menu, MF_STRING, ID_SHOW, w!("Show YouTube Player"));
        let _ = AppendMenuW(menu, MF_STRING, ID_PLAY_PAUSE, w!("Play / Pause"));
        let _ = AppendMenuW(menu, MF_SEPARATOR, 0, PCWSTR::null());
        let _ = AppendMenuW(menu, MF_STRING, ID_QUIT, w!("Quit"));

        let mut pt = POINT::default();
        let _ = GetCursorPos(&mut pt);
        let _ = SetForegroundWindow(hwnd);
        let cmd = TrackPopupMenu(
            menu,
            TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_BOTTOMALIGN,
            pt.x,
            pt.y,
            Some(0),
            hwnd,
            None,
        )
        .0 as usize;
        let _ = PostMessageW(Some(hwnd), WM_NULL, WPARAM(0), LPARAM(0));
        let _ = DestroyMenu(menu);

        match cmd {
            ID_SHOW => {
                let _ = proxy.send_event(UserEvent::TrayShow);
            }
            ID_PLAY_PAUSE => {
                let _ = proxy.send_event(UserEvent::TrayPlayPause);
            }
            ID_QUIT => {
                let _ = proxy.send_event(UserEvent::TrayQuit);
            }
            _ => {}
        }
    }
}

unsafe extern "system" fn wnd_proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    unsafe {
        let ptr = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut TrayState;
        if !ptr.is_null() {
            let state = &*ptr;
            if msg == WM_TRAY {
                match (lparam.0 & 0xffff) as u32 {
                    WM_LBUTTONUP | WM_LBUTTONDBLCLK => {
                        let _ = state.proxy.send_event(UserEvent::TrayShow);
                    }
                    WM_RBUTTONUP | WM_CONTEXTMENU => {
                        show_menu(hwnd, &state.proxy);
                    }
                    _ => {}
                }
                return LRESULT(0);
            }
            if state.taskbar_created != 0 && msg == state.taskbar_created {
                let _ = Shell_NotifyIconW(NIM_ADD, &state.nid);
                return LRESULT(0);
            }
        }
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }
}
