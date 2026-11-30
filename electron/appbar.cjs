// Reserve a strip at the bottom of a screen (Win32 app bar) so maximized windows stop above PrismTB.
// Each monitor's bar window registers on its own.
const koffi = require('koffi')
const { screen } = require('electron')

const RECT = koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const APPBARDATA = koffi.struct('APPBARDATA', {
  cbSize: 'uint32', hWnd: 'uintptr_t', uCallbackMessage: 'uint32', uEdge: 'uint32', rc: RECT, lParam: 'intptr_t',
})
const shell32 = koffi.load('shell32.dll')
const SHAppBarMessage = shell32.func('uintptr_t __stdcall SHAppBarMessage(uint32 msg, _Inout_ APPBARDATA *data)')

const ABM_NEW = 0, ABM_REMOVE = 1, ABM_QUERYPOS = 2, ABM_SETPOS = 3, ABE_BOTTOM = 3

const registered = new Set() // hwnds

function hwndOf(win) {
  const b = win.getNativeWindowHandle()
  return Number(b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0)))
}

function reserve(win, display, heightDip) {
  const hWnd = hwndOf(win)
  // Re-registering on every change makes Windows shuffle our window; register once, then only update the position.
  const alreadyRegistered = registered.has(hWnd)
  const b = display.bounds
  // Convert DIPs to the physical pixels Win32 expects (correct on mixed-DPI setups too).
  const tl = screen.dipToScreenPoint({ x: b.x, y: b.y })
  const br = screen.dipToScreenPoint({ x: b.x + b.width, y: b.y + b.height })
  const heightPx = Math.round(heightDip * display.scaleFactor)
  const data = {
    cbSize: koffi.sizeof(APPBARDATA), hWnd, uCallbackMessage: 0, uEdge: ABE_BOTTOM,
    rc: { left: tl.x, right: br.x, bottom: br.y, top: br.y - heightPx },
    lParam: 0,
  }
  if (!alreadyRegistered) SHAppBarMessage(ABM_NEW, data)
  SHAppBarMessage(ABM_QUERYPOS, data)
  // Keep our requested height even if the system shifted the rect (e.g. a visible taskbar).
  data.rc.top = data.rc.bottom - heightPx
  SHAppBarMessage(ABM_SETPOS, data)
  registered.add(hWnd)
}

function removeOne(hWnd) {
  const data = { cbSize: koffi.sizeof(APPBARDATA), hWnd, uCallbackMessage: 0, uEdge: ABE_BOTTOM, rc: { left: 0, top: 0, right: 0, bottom: 0 }, lParam: 0 }
  try { SHAppBarMessage(ABM_REMOVE, data) } catch {}
  registered.delete(hWnd)
}

// release(win) removes one bar's reservation; release() removes them all.
function release(win) {
  if (win) { try { removeOne(hwndOf(win)) } catch {} return }
  for (const h of [...registered]) removeOne(h)
}

module.exports = { reserve, release }
