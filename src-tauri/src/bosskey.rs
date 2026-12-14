//! 老板键：全局生效，在别的 App 里按也能藏起来。

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::store;
use crate::util::R;

static REGISTERED: AtomicBool = AtomicBool::new(false);
// 当前设定的快捷键，空串表示关掉
static CURRENT: Mutex<String> = Mutex::new(String::new());
// macOS 上记是否藏着；其他平台记被藏起来的窗口，再按一次时只恢复这些
static MAC_HIDDEN: AtomicBool = AtomicBool::new(false);
static HIDDEN: Mutex<Vec<String>> = Mutex::new(Vec::new());

#[cfg(windows)]
pub fn moyu_hidden() -> bool {
    HIDDEN.lock().unwrap().iter().any(|label| label == "moyu")
}

#[cfg(windows)]
pub fn forget_moyu() {
    HIDDEN.lock().unwrap().retain(|label| label != "moyu");
}

/// { accelerator, registered }：设了却没注册上，多半是被其他 App 占用
pub fn status() -> Value {
    json!({ "accelerator": *CURRENT.lock().unwrap(), "registered": REGISTERED.load(Ordering::Relaxed) })
}

#[cfg(target_os = "macos")]
fn toggle(app: &AppHandle) {
    if MAC_HIDDEN.swap(false, Ordering::Relaxed) {
        let _ = app.set_dock_visibility(true);
        // 只恢复藏之前可见的窗口，不抢焦点
        let _ = app.show();
        return;
    }
    if !app.webview_windows().values().any(|w| w.is_visible().unwrap_or(false)) {
        return;
    }
    MAC_HIDDEN.store(true, Ordering::Relaxed);
    let _ = app.set_dock_visibility(false);
    // 等同 ⌘H：全屏窗口也能正确藏起来，焦点还给之前的 App
    let _ = app.hide();
}

#[cfg(not(target_os = "macos"))]
fn toggle(app: &AppHandle) {
    let mut hidden = HIDDEN.lock().unwrap();
    if !hidden.is_empty() {
        for label in hidden.drain(..) {
            if let Some(w) = app.get_webview_window(&label) {
                let _ = w.show();
            }
        }
        return;
    }
    for (label, w) in app.webview_windows() {
        if w.is_visible().unwrap_or(false) {
            let _ = w.hide();
            hidden.push(label);
        }
    }
}

fn bind(app: &AppHandle, accelerator: &str) -> Result<(), String> {
    app.global_shortcut()
        .on_shortcut(accelerator, |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                toggle(app);
            }
        })
        .map_err(|e| e.to_string())
}

pub fn register(app: &AppHandle) {
    let _ = &HIDDEN;
    let accelerator = store::get_boss_key();
    if !accelerator.is_empty() {
        match bind(app, &accelerator) {
            Ok(()) => REGISTERED.store(true, Ordering::Relaxed),
            Err(e) => crate::applog!("老板键 {accelerator} 注册失败，可能被其他 App 占用：{e}"),
        }
    }
    *CURRENT.lock().unwrap() = accelerator;
}

/// 换成新快捷键，传空串即关掉；新键注册不上就退回原来的，不保存
pub fn set(app: &AppHandle, accelerator: &str) -> R<Value> {
    let accelerator = accelerator.trim();
    {
        let mut current = CURRENT.lock().unwrap();
        if REGISTERED.swap(false, Ordering::Relaxed) {
            let _ = app.global_shortcut().unregister(current.as_str());
        }
        if !accelerator.is_empty() {
            if let Err(e) = bind(app, accelerator) {
                crate::applog!("老板键 {accelerator} 注册失败：{e}");
                if !current.is_empty() && bind(app, &current).is_ok() {
                    REGISTERED.store(true, Ordering::Relaxed);
                }
                return Err("这个快捷键用不了，可能被系统或其他 App 占用，换一个试试".into());
            }
            REGISTERED.store(true, Ordering::Relaxed);
        }
        *current = accelerator.to_string();
    }
    store::save_boss_key(accelerator);
    Ok(status())
}
