//! 摸鱼窗口：Windows 借用任务栏空白区域，其他平台保留浮窗。

use std::{sync::Arc, time::Duration};

use serde_json::json;
use tauri::{AppHandle, Emitter, Listener, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tokio::sync::Notify;

#[cfg(not(windows))]
use crate::store;
use crate::util::R;

#[cfg(windows)]
mod recovery;
#[cfg(windows)]
mod taskbar;

#[cfg(not(windows))]
// 上次的位置所在的显示器已经拔掉时，退回默认位置
fn saved_bounds(app: &AppHandle) -> Option<(f64, f64, f64, f64)> {
    let b = store::get_moyu()["bounds"].clone();
    let (x, y, w, h) = (
        b["x"].as_f64()?,
        b["y"].as_f64()?,
        b["width"].as_f64()?,
        b["height"].as_f64()?,
    );
    let visible = app.available_monitors().ok()?.iter().any(|m| {
        let s = m.scale_factor();
        let (mx, my) = (m.position().x as f64 / s, m.position().y as f64 / s);
        let (mw, mh) = (m.size().width as f64 / s, m.size().height as f64 / s);
        x < mx + mw && x + w > mx && y < my + mh && y + h > my
    });
    visible.then_some((x, y, w, h))
}

pub async fn open(app: AppHandle, book_id: String, chapter_id: String, para: i64) -> R<()> {
    if let Some(w) = app.get_webview_window("moyu") {
        let _ = w.set_focus();
        return Ok(());
    }
    let main = app.get_webview_window("main").ok_or("找不到主窗口")?;
    let mut url = main.url().map_err(|e| e.to_string())?;
    let mode = if cfg!(windows) { "&taskbar=1" } else { "" };
    url.set_fragment(Some(&format!("/moyu/{book_id}/{chapter_id}?para={para}{mode}")));

    #[cfg(windows)]
    let prefs = crate::store::get_moyu();
    // 远程桌面和串流也会受防截屏影响。仅在 Windows 用户明确开启远程显示时允许捕获。
    #[cfg(windows)]
    let protect = prefs["allowScreenCapture"].as_bool() != Some(true);
    #[cfg(not(windows))]
    let protect = true;

    let builder = WebviewWindowBuilder::new(&app, "moyu", WebviewUrl::External(url))
        .title("番茄小说")
        .visible(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        // Windows 只在系统托盘保留入口，正文仍覆盖任务栏的空白处。
        .skip_taskbar(cfg!(windows))
        .minimizable(false)
        .maximizable(false)
        .visible_on_all_workspaces(true)
        .content_protected(protect);
    #[cfg(windows)]
    let builder = builder.resizable(false).inner_size(420.0, 48.0);
    #[cfg(not(windows))]
    let builder = {
        let builder = builder.inner_size(420.0, 220.0).min_inner_size(200.0, 80.0);
        match saved_bounds(&app) {
            Some((x, y, w, h)) => builder.position(x, y).inner_size(w, h),
            None => builder,
        }
    };

    // build 完成时 WebView 可能还停在 about:blank。页面挂载后再切换窗口。
    let ready = Arc::new(Notify::new());
    let signal = ready.clone();
    let listener = app.listen("moyu:ready", move |_| signal.notify_one());
    let win = builder.build().map_err(|e| {
        app.unlisten(listener);
        e.to_string()
    })?;
    let loaded = tokio::time::timeout(Duration::from_secs(10), ready.notified()).await;
    app.unlisten(listener);
    if loaded.is_err() {
        let _ = win.close();
        return Err("摸鱼页面加载超时，请重试".into());
    }
    #[cfg(windows)]
    let side = match prefs["taskbarSide"].as_str() {
        Some("left") => taskbar::Side::Left,
        Some("right") => taskbar::Side::Right,
        _ => taskbar::Side::Auto,
    };
    #[cfg(windows)]
    let exit_key_bound = {
        let result = taskbar::slot(side)
            .await
            .and_then(|rect| taskbar::place(&win, rect))
            .and_then(|_| recovery::install(&app));
        match result {
            Ok(bound) => bound,
            Err(e) => {
                let _ = win.close();
                return Err(e);
            }
        }
    };

    // macOS 先退出全屏再隐藏，防止留下一个黑屏的空桌面。
    let was_full = main.is_fullscreen().unwrap_or(false);
    if was_full {
        let _ = main.set_fullscreen(false);
        for _ in 0..30 {
            if !main.is_fullscreen().unwrap_or(false) {
                break;
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }

    let reader = main.clone();
    #[cfg(not(windows))]
    let w = win.clone();
    win.on_window_event(move |event| {
        #[cfg(not(windows))]
        if matches!(event, WindowEvent::CloseRequested { .. }) {
            if let (Ok(p), Ok(s), Ok(f)) = (w.outer_position(), w.inner_size(), w.scale_factor()) {
                store::save_moyu(json!({
                    "bounds": { "x": p.x as f64 / f, "y": p.y as f64 / f, "width": s.width as f64 / f, "height": s.height as f64 / f }
                }));
            }
        }
        // Alt+F4 和任务栏菜单关闭不会经过前端的退出命令。
        if matches!(event, WindowEvent::Destroyed) {
            #[cfg(windows)]
            recovery::uninstall(reader.app_handle(), exit_key_bound);
            let _ = reader.show();
            let _ = reader.unminimize();
            if was_full {
                let _ = reader.set_fullscreen(true);
            }
            let _ = reader.set_focus();
        }
    });

    if let Err(e) = win.show().and_then(|_| main.hide()) {
        let _ = win.close();
        return Err(e.to_string());
    }
    let _ = win.set_focus();
    #[cfg(windows)]
    tauri::async_runtime::spawn(taskbar::follow(win, side));
    Ok(())
}

/// × / Esc 退出时还要把阅读位置交给主窗口。
pub fn close(app: &AppHandle, chapter_id: String, para: i64) -> R<()> {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.emit("moyu:exit", json!({ "chapterId": chapter_id, "para": para }));
    }
    if let Some(w) = app.get_webview_window("moyu") {
        w.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}
