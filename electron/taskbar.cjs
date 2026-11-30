// Opt-in auto-hide for the original Windows taskbar, via the documented SHAppBarMessage API.
// The setting is stored by Windows, so the caller must restore it on exit and after a crash.
const koffi = require('koffi')

const RECT = koffi.struct('TB_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const APPBARDATA = koffi.struct('TB_APPBARDATA', {
  cbSize: 'uint32', hWnd: 'uintptr_t', uCallbackMessage: 'uint32', uEdge: 'uint32', rc: RECT, lParam: 'intptr_t',
})
const user32 = koffi.load('user32.dll')
const shell32 = koffi.load('shell32.dll')
const FindWindowW = user32.func('uintptr_t __stdcall FindWindowW(str16 cls, str16 title)')
const SHAppBarMessage = shell32.func('uintptr_t __stdcall SHAppBarMessage(uint32 msg, _Inout_ TB_APPBARDATA *data)')

const FindWindowExW = user32.func('uintptr_t __stdcall FindWindowExW(uintptr_t parent, uintptr_t after, str16 cls, str16 title)')
const ShowWindow = user32.func('bool __stdcall ShowWindow(uintptr_t h, int cmd)')
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(uintptr_t h)')
const SW_HIDE = 0, SW_SHOWNA = 8

const ABM_GETSTATE = 4, ABM_SETSTATE = 10
const ABS_AUTOHIDE = 1, ABS_ALWAYSONTOP = 2

function data(extra = {}) {
  return {
    cbSize: koffi.sizeof(APPBARDATA), hWnd: FindWindowW('Shell_TrayWnd', null), uCallbackMessage: 0, uEdge: 3,
    rc: { left: 0, top: 0, right: 0, bottom: 0 }, lParam: 0, ...extra,
  }
}

// Returns true if the Windows taskbar is currently set to auto-hide.
function isAutoHide() {
  return (Number(SHAppBarMessage(ABM_GETSTATE, data())) & ABS_AUTOHIDE) !== 0
}

function setAutoHide(on) {
  const state = Number(SHAppBarMessage(ABM_GETSTATE, data()))
  const next = on ? (state | ABS_AUTOHIDE) : (state & ~ABS_AUTOHIDE)
  // Keep "always on top" set; Windows expects it alongside auto-hide.
  SHAppBarMessage(ABM_SETSTATE, data({ lParam: next | ABS_ALWAYSONTOP }))
}

// Auto-hide alone still lets the taskbar pop up (screen-edge hover, flashing apps, focus), which would cover
// PrismTB. Hiding the taskbar windows themselves keeps it gone; the caller re-asserts it and restores on exit.
function primaryTaskbar() { return FindWindowW('Shell_TrayWnd', null) }
function secondaryTaskbars() {
  const out = []
  let h = 0
  for (let i = 0; i < 8; i++) { // one per extra monitor
    h = FindWindowExW(0, h, 'Shell_SecondaryTrayWnd', null)
    if (!h) break
    out.push(h)
  }
  return out
}
// kind: 'primary' | 'secondary' | 'all'
function windowsOf(kind) {
  const list = []
  if (kind !== 'secondary') { const p = primaryTaskbar(); if (p) list.push(p) }
  if (kind !== 'primary') list.push(...secondaryTaskbars())
  return list
}
function anyVisible(kind = 'all') { return windowsOf(kind).some((h) => IsWindowVisible(h)) }
function setHidden(kind, hide) { windowsOf(kind).forEach((h) => ShowWindow(h, hide ? SW_HIDE : SW_SHOWNA)) }
function setWindowsHidden(hide) { setHidden('all', hide) }

module.exports = { isAutoHide, setAutoHide, anyVisible, setHidden, setWindowsHidden }
