//! Windows 摸鱼期间的退出入口，不依赖正文可见、鼠标位置或键盘焦点。
use std::time::Duration;

use tauri::{
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewWindow,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::util::R;

const EXIT_KEY: &str = "Ctrl+Shift+F9";
const TRAY_ID: &str = "moyu-exit";

pub fn install(app: &AppHandle) -> R<bool> {
    let shortcuts = app.global_shortcut();
    // 不覆盖用户已注册的老板键。快捷键被占用时仍可通过托盘退出。
    let bound = !shortcuts.is_registered(EXIT_KEY)
        && shortcuts
            .on_shortcut(EXIT_KEY, |app, _, event| {
                if event.state == ShortcutState::Pressed {
                    request_exit(app);
                }
            })
            .is_ok();

    let tray = app.default_window_icon().and_then(|icon| {
        TrayIconBuilder::with_id(TRAY_ID)
            .icon(icon.clone())
            .tooltip("番茄小说 · 点击返回阅读页")
            .on_tray_icon_event(|tray, event| {
                if matches!(
                    event,
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    }
                ) {
                    request_exit(tray.app_handle());
                }
            })
            .build(app)
            .ok()
    });
    if !bound && tray.is_none() {
        return Err("无法启用退出快捷键和托盘图标，已保留阅读页".into());
    }
    Ok(bound)
}

pub fn uninstall(app: &AppHandle, bound: bool) {
    if bound {
        let _ = app.global_shortcut().unregister(EXIT_KEY);
    }
    app.remove_tray_by_id(TRAY_ID);
    crate::bosskey::forget_moyu();
}

fn request_exit(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("moyu") {
        tauri::async_runtime::spawn(exit(win));
    }
}

pub async fn exit(win: WebviewWindow) {
    // 优先沿用 × 的逻辑回传最新阅读进度。页面卡住时也必须能退出。
    let Ok(hwnd) = win.hwnd().map(|h| h.0 as usize) else {
        return;
    };
    if win.emit_to("moyu", "moyu:request-exit", ()).is_ok() {
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
    let app = win.app_handle();
    // 期间用户可能已经退出并打开了新的摸鱼窗口。
    let Some(current) = app.get_webview_window("moyu") else {
        return;
    };
    if current.hwnd().map(|h| h.0 as usize).ok() != Some(hwnd) {
        return;
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
    let _ = current.destroy();
}
