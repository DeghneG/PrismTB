// Window control that Electron has no API for: asking another program's window to close.
// WM_CLOSE is exactly what clicking the X on a taskbar thumbnail sends, so the app can still ask "save changes?".
const koffi = require('koffi')
const user32 = koffi.load('user32.dll')
const PostMessageW = user32.func('bool __stdcall PostMessageW(uintptr_t h, uint32 m, uintptr_t w, intptr_t l)')
const IsWindow = user32.func('bool __stdcall IsWindow(uintptr_t h)')
const WM_CLOSE = 0x0010

function closeWindow(hwnd) {
  const h = Number(hwnd)
  if (!Number.isFinite(h) || !h || !IsWindow(h)) return false
  return PostMessageW(h, WM_CLOSE, 0, 0)
}

module.exports = { closeWindow }
