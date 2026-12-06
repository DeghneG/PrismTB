// "Hidden icons" (^) support: drives Windows' own notification-area chevron so the real overflow
// flyout (with its native icon menus) opens from PrismTB. Works on Windows 10; Windows 11's new
// taskbar has no such button, in which case hasChevron() is false and the UI hides the ^.
const koffi = require('koffi')

const RECT = koffi.struct('TR_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const user32 = koffi.load('user32.dll')
const FindWindowW = user32.func('uintptr_t __stdcall FindWindowW(str16 cls, str16 title)')
const FindWindowExW = user32.func('uintptr_t __stdcall FindWindowExW(uintptr_t parent, uintptr_t after, str16 cls, str16 title)')
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(uintptr_t h)')
const GetWindowLongW = user32.func('int32 __stdcall GetWindowLongW(uintptr_t h, int index)')
const GWL_STYLE = -16, WS_VISIBLE = 0x10000000
const PostMessageW = user32.func('bool __stdcall PostMessageW(uintptr_t h, uint32 m, uintptr_t w, intptr_t l)')
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(uintptr_t h, _Out_ TR_RECT *r)')
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(uintptr_t h, uintptr_t after, int x, int y, int cx, int cy, uint32 flags)')

const BM_CLICK = 0x00f5
const SWP_NOSIZE = 0x1, SWP_NOZORDER = 0x4, SWP_NOACTIVATE = 0x10

function chevronButton() {
  const tray = FindWindowW('Shell_TrayWnd', null)
  if (!tray) return 0
  const notify = FindWindowExW(tray, 0, 'TrayNotifyWnd', null)
  if (!notify) return 0
  const btn = FindWindowExW(notify, 0, 'Button', null)
  // Windows hides this button when "always show all icons" is on (nothing is overflowing).
  // Check the button's own style, not effective visibility: the whole taskbar may be hidden by PrismTB.
  return btn && (GetWindowLongW(btn, GWL_STYLE) & WS_VISIBLE) ? btn : 0
}

function hasChevron() {
  try { return chevronButton() !== 0 } catch { return false }
}

// Opens the real overflow flyout, then moves it over anchorXPhysical, just above the bar of the clicked monitor.
// area = { left, right, barTop } in physical pixels.
function showOverflow(anchorXPhysical, area) {
  const btn = chevronButton()
  if (!btn) return false
  PostMessageW(btn, BM_CLICK, 0, 0)
  if (typeof anchorXPhysical === 'number' && area) {
    // Move the flyout the moment it appears (every few ms), so it never shows at Windows' own spot and then jumps.
    let tries = 0
    const timer = setInterval(() => {
      tries++
      try {
        const ov = FindWindowW('NotifyIconOverflowWindow', null)
        if (ov && IsWindowVisible(ov)) {
          const r = {}
          GetWindowRect(ov, r)
          const w = r.right - r.left, h = r.bottom - r.top
          const x = Math.max(area.left, Math.min(area.right - w, Math.round(anchorXPhysical - w / 2)))
          const y = area.barTop - h
          if (r.left !== x || r.top !== y) SetWindowPos(ov, 0, x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)
          if (tries > 12 && r.left === x && r.top === y) clearInterval(timer)
        }
      } catch {}
      if (tries > 120) clearInterval(timer)
    }, 8)
  }
  return true
}

function overflowVisible() {
  try { const ov = FindWindowW('NotifyIconOverflowWindow', null); return !!ov && IsWindowVisible(ov) } catch { return false }
}

module.exports = { hasChevron, showOverflow, overflowVisible }
