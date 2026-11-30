// Reserve a strip at the bottom of the screen (Win32 app bar) so maximized windows stop above PrismTB.
const koffi = require('koffi')

const RECT = koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const APPBARDATA = koffi.struct('APPBARDATA', {
  cbSize: 'uint32', hWnd: 'uintptr_t', uCallbackMessage: 'uint32', uEdge: 'uint32', rc: RECT, lParam: 'intptr_t',
})
const shell32 = koffi.load('shell32.dll')
const SHAppBarMessage = shell32.func('uintptr_t __stdcall SHAppBarMessage(uint32 msg, _Inout_ APPBARDATA *data)')

const ABM_NEW = 0, ABM_REMOVE = 1, ABM_QUERYPOS = 2, ABM_SETPOS = 3, ABE_BOTTOM = 3

let registered = null // hwnd

function hwndOf(win) {
  const b = win.getNativeWindowHandle()
  return b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))
}

function reserve(win, display, heightDip) {
  // Re-registering on every change makes Windows shuffle our window; register once, then only update the position.
  const alreadyRegistered = registered != null
  const hWnd = Number(hwndOf(win))
  const sf = display.scaleFactor
  const b = display.bounds
  const data = {
    cbSize: koffi.sizeof(APPBARDATA), hWnd, uCallbackMessage: 0, uEdge: ABE_BOTTOM,
    rc: {
      left: Math.round(b.x * sf), right: Math.round((b.x + b.width) * sf),
      bottom: Math.round((b.y + b.height) * sf), top: Math.round((b.y + b.height - heightDip) * sf),
    },
    lParam: 0,
  }
  if (!alreadyRegistered) SHAppBarMessage(ABM_NEW, data)
  SHAppBarMessage(ABM_QUERYPOS, data)
  // Keep our requested height even if the system shifted the rect (e.g. a visible taskbar).
  data.rc.top = data.rc.bottom - Math.round(heightDip * sf)
  SHAppBarMessage(ABM_SETPOS, data)
  registered = hWnd
}

function release() {
  if (registered == null) return
  const data = { cbSize: koffi.sizeof(APPBARDATA), hWnd: registered, uCallbackMessage: 0, uEdge: ABE_BOTTOM, rc: { left: 0, top: 0, right: 0, bottom: 0 }, lParam: 0 }
  try { SHAppBarMessage(ABM_REMOVE, data) } catch {}
  registered = null
}

module.exports = { reserve, release }
