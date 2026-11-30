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

module.exports = { isAutoHide, setAutoHide }
