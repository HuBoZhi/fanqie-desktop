//! Windows 主任务栏上的单行阅读区。只查询系统控件的矩形，不修改 Explorer。
use std::time::Duration;

use tauri::WebviewWindow;
use windows::{
    core::{w, Result},
    Win32::{
        Foundation::{POINT, RECT},
        Graphics::Gdi::{GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST},
        System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED},
        UI::{Accessibility::*, HiDpi::GetDpiForWindow, WindowsAndMessaging::*},
    },
};

use crate::util::R;

#[derive(Clone, Copy)]
pub enum Side {
    Auto,
    Left,
    Right,
}

// UIA 和 GetWindowRect 在本进程中都使用物理像素。一次取回控件类型和边界，
// 不按任务栏左右对齐方式猜图标的位置，也不读取其他应用的标题。
unsafe fn measure(side: Side) -> Result<Option<RECT>> {
    let tray = FindWindowW(w!("Shell_TrayWnd"), None)?;
    let mut bar = RECT::default();
    GetWindowRect(tray, &mut bar)?;
    // 自动隐藏的任务栏仍有完整的窗口矩形，但可能只剩一两像素在屏幕内。
    let mut info = MONITORINFO {
        cbSize: std::mem::size_of::<MONITORINFO>() as u32,
        ..Default::default()
    };
    GetMonitorInfoW(MonitorFromWindow(tray, MONITOR_DEFAULTTONEAREST), &mut info).ok()?;
    bar.top = bar.top.max(info.rcMonitor.top);
    bar.bottom = bar.bottom.min(info.rcMonitor.bottom);
    let dpi = GetDpiForWindow(tray) as i32;
    let height = bar.bottom - bar.top;
    if dpi == 0 || height < 24 * dpi / 96 || height >= bar.right - bar.left {
        return Ok(None);
    }

    let ui: IUIAutomation = CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER)?;
    let cache = ui.CreateCacheRequest()?;
    cache.AddProperty(UIA_BoundingRectanglePropertyId)?;
    cache.AddProperty(UIA_ControlTypePropertyId)?;
    let elements =
        ui.ElementFromHandle(tray)?
            .FindAllBuildCache(TreeScope_Descendants, &ui.CreateTrueCondition()?, &cache)?;
    let mut occupied = Vec::new();
    for i in 0..elements.Length()? {
        let el = elements.GetElement(i)?;
        let kind = el.CachedControlType()?;
        let rect = el.CachedBoundingRectangle()?;
        if rect.bottom <= bar.top || rect.top >= bar.bottom || rect.left >= rect.right {
            continue;
        }
        // 跳过横跨任务栏的布局容器，保留第三方工具条、开始按钮、搜索框、应用和托盘。
        if kind == UIA_PaneControlTypeId && rect.right - rect.left > (bar.right - bar.left) / 2 {
            continue;
        }
        if [
            UIA_ButtonControlTypeId,
            UIA_PaneControlTypeId,
            UIA_ImageControlTypeId,
            UIA_TextControlTypeId,
            UIA_ListItemControlTypeId,
            UIA_CheckBoxControlTypeId,
            UIA_EditControlTypeId,
            UIA_SplitButtonControlTypeId,
        ]
        .contains(&kind)
        {
            occupied.push((rect.left, rect.right));
        }
    }
    if occupied.is_empty() {
        return Ok(None);
    }
    let (left, right) = widest_gap(bar.left, bar.right, side, &mut occupied);
    let inset = 8 * dpi / 96;
    bar.left = left + inset;
    bar.right = right - inset;
    Ok((bar.right - bar.left >= 120 * dpi / 96).then_some(bar))
}

pub async fn slot(side: Side) -> R<RECT> {
    // UI Automation 必须离开窗口线程，COM 对象也只在初始化它们的线程上使用。
    let task = tauri::async_runtime::spawn_blocking(move || unsafe {
        CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
        let result = measure(side);
        CoUninitialize();
        result
    });
    tokio::time::timeout(Duration::from_secs(4), task)
        .await
        .map_err(|_| "读取任务栏超时")?
        .map_err(|e| e.to_string())?
        .map_err(|e| format!("无法读取任务栏：{e}"))?
        .ok_or_else(|| match side {
            Side::Auto => "任务栏没有足够的横向空白，请先腾出一些空间".into(),
            Side::Left => "任务栏左侧空间不足，请在设置里改选右侧或自动".into(),
            Side::Right => "任务栏右侧空间不足，请在设置里改选左侧或自动".into(),
        })
}

pub fn place(win: &WebviewWindow, rect: RECT) -> R<()> {
    let hwnd = win.hwnd().map_err(|e| e.to_string())?;
    unsafe {
        SetWindowPos(
            hwnd,
            Some(HWND_TOPMOST),
            rect.left,
            rect.top,
            rect.right - rect.left,
            rect.bottom - rect.top,
            SWP_NOACTIVATE,
        )
    }
    .map_err(|e| e.to_string())
}

// 任务栏刷新后即便可用空间没变，窗口也可能被移走或压在 Explorer 后面。
fn needs_placement(win: &WebviewWindow, rect: RECT) -> R<bool> {
    let hwnd = win.hwnd().map_err(|e| e.to_string())?;
    unsafe {
        let mut actual = RECT::default();
        GetWindowRect(hwnd, &mut actual).map_err(|e| e.to_string())?;
        if actual != rect {
            return Ok(true);
        }
        let center = POINT {
            x: (rect.left + rect.right) / 2,
            y: (rect.top + rect.bottom) / 2,
        };
        let covering = GetAncestor(WindowFromPoint(center), GA_ROOT);
        Ok(FindWindowW(w!("Shell_TrayWnd"), None).ok() == Some(covering))
    }
}

pub async fn follow(win: WebviewWindow, side: Side) {
    loop {
        tokio::time::sleep(Duration::from_secs(2)).await;
        match win.is_visible() {
            Err(_) => return, // 窗口已销毁
            Ok(false) if crate::bosskey::moyu_hidden() => continue,
            Ok(false) => break,
            Ok(true) => {}
        }
        if win.is_minimized().unwrap_or(false) {
            break;
        }
        let Ok(rect) = slot(side).await else { break };
        // 计算期间可能刚按下老板键，不能把主动隐藏误判为异常。
        if crate::bosskey::moyu_hidden() {
            continue;
        }
        match needs_placement(&win, rect) {
            Ok(false) => {}
            Ok(true) if place(&win, rect).is_ok() => {}
            _ => break,
        }
    }
    if !crate::bosskey::moyu_hidden() {
        super::recovery::exit(win).await;
    }
}

fn widest_gap(start: i32, end: i32, side: Side, occupied: &mut [(i32, i32)]) -> (i32, i32) {
    let center = start + (end - start) / 2;
    let (start, end) = match side {
        Side::Auto => (start, end),
        Side::Left => (start, center),
        Side::Right => (center, end),
    };
    occupied.sort_unstable();
    let mut cursor = start;
    let mut best = (start, start);
    for &(left, right) in occupied.iter().chain([(end, end)].iter()) {
        let left = left.min(end);
        if left - cursor > best.1 - best.0 {
            best = (cursor, left);
        }
        cursor = cursor.max(right);
    }
    best
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centered_icons_and_tray() {
        let mut used = [(2239, 2560), (782, 837), (841, 1115), (1118, 1778), (2099, 2229)];
        assert_eq!(widest_gap(0, 2560, Side::Auto, &mut used), (0, 782));
    }

    #[test]
    fn manual_side_respects_widgets() {
        let mut used = [(782, 1778), (2099, 2229), (2239, 2560)];
        assert_eq!(widest_gap(0, 2560, Side::Left, &mut used), (0, 782));
        assert_eq!(widest_gap(0, 2560, Side::Right, &mut used), (1778, 2099));
    }

    #[test]
    fn manual_side_does_not_cross_center_or_switch_sides() {
        let mut used = [(0, 300), (1400, 1600)];
        assert_eq!(widest_gap(0, 1600, Side::Left, &mut used), (300, 800));
        assert_eq!(widest_gap(0, 1600, Side::Right, &mut used), (800, 1400));
        assert_eq!(widest_gap(0, 1600, Side::Left, &mut [(0, 900)]), (0, 0));
    }

    #[test]
    fn left_aligned_and_overlapping_widgets() {
        let mut used = [(-10, 350), (100, 500), (1200, 1500), (1499, 1650)];
        assert_eq!(widest_gap(0, 1600, Side::Auto, &mut used), (500, 1200));
    }

    #[test]
    fn no_room() {
        assert_eq!(widest_gap(0, 1024, Side::Auto, &mut [(0, 1024)]), (0, 0));
    }
}
