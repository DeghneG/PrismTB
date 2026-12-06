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
    // The flyout is drawn by Windows, so it is animated from outside: the moment it appears it is made see-through and
    // dropped a little, then GSAP eases it up into place while it fades in. Nothing is ever shown at Windows' own spot.
    let tries = 0
    const timer = setInterval(() => {
      tries++
      try {
        const ov = FindWindowW('NotifyIconOverflowWindow', null)
        if (ov && IsWindowVisible(ov)) {
          clearInterval(timer)
          const r = {}
          GetWindowRect(ov, r)
          const w = r.right - r.left, h = r.bottom - r.top
          const x = Math.max(area.left, Math.min(area.right - w, Math.round(anchorXPhysical - w / 2)))
          const y = area.barTop - h
          animateIn(ov, x, y)
        }
      } catch {}
      if (tries > 120) clearInterval(timer)
    }, 8)
  }
  return true
}

const GetWindowLongPtrW = user32.func('intptr_t __stdcall GetWindowLongPtrW(uintptr_t h, int i)')
const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(uintptr_t h, int i, intptr_t v)')
const SetLayeredWindowAttributes = user32.func('bool __stdcall SetLayeredWindowAttributes(uintptr_t h, uint32 key, uint8 alpha, uint32 flags)')
const GWL_EXSTYLE = -20, WS_EX_LAYERED = 0x80000, LWA_ALPHA = 2
let gsap = null
function animateIn(ov, x, y) {
  const place = (dy) => SetWindowPos(ov, 0, x, Math.round(y + dy), 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE)
  const settle = () => { try { SetLayeredWindowAttributes(ov, 0, 255, LWA_ALPHA); SetWindowLongPtrW(ov, GWL_EXSTYLE, Number(GetWindowLongPtrW(ov, GWL_EXSTYLE)) & ~WS_EX_LAYERED); place(0) } catch {} }
  try {
    gsap ??= (require('gsap').gsap || require('gsap').default)
    SetWindowLongPtrW(ov, GWL_EXSTYLE, Number(GetWindowLongPtrW(ov, GWL_EXSTYLE)) | WS_EX_LAYERED)
    SetLayeredWindowAttributes(ov, 0, 0, LWA_ALPHA)
    const RISE = 22
    place(RISE)
    const s = { p: 0 }
    gsap.to(s, {
      p: 1, duration: 0.42, ease: 'expo.out',
      onUpdate: () => {
        try {
          if (!IsWindowVisible(ov)) { gsap.killTweensOf(s); settle(); return } // closed while animating
          SetLayeredWindowAttributes(ov, 0, Math.min(255, Math.round(Math.min(1, s.p * 1.6) * 255)), LWA_ALPHA)
          place(RISE * (1 - s.p))
        } catch {}
      },
      onComplete: settle,
    })
  } catch { settle() }
}

function overflowVisible() {
  try { const ov = FindWindowW('NotifyIconOverflowWindow', null); return !!ov && IsWindowVisible(ov) } catch { return false }
}

module.exports = { hasChevron, showOverflow, overflowVisible }
