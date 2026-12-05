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

// ---- bring a window to the front (what clicking a taskbar button does) ----
const kernel32 = koffi.load('kernel32.dll')
const IsIconic = user32.func('bool __stdcall IsIconic(uintptr_t h)')
const ShowWindow = user32.func('bool __stdcall ShowWindow(uintptr_t h, int cmd)')
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(uintptr_t h)')
const BringWindowToTop = user32.func('bool __stdcall BringWindowToTop(uintptr_t h)')
const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()')
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(uintptr_t h, _Out_ uint32 *pid)')
const AttachThreadInput = user32.func('bool __stdcall AttachThreadInput(uint32 from, uint32 to, bool attach)')
const GetCurrentThreadId = kernel32.func('uint32 __stdcall GetCurrentThreadId()')
const SW_RESTORE = 9

// Windows only lets the foreground program hand focus over, so briefly share its input queue first.
function focusWindow(hwnd) {
  const h = Number(hwnd)
  if (!Number.isFinite(h) || !h || !IsWindow(h)) return false
  if (IsIconic(h)) ShowWindow(h, SW_RESTORE)
  const fg = GetForegroundWindow()
  const fgThread = fg ? GetWindowThreadProcessId(fg, [0]) : 0
  const me = GetCurrentThreadId()
  const attached = !!fgThread && fgThread !== me && AttachThreadInput(me, fgThread, true)
  BringWindowToTop(h)
  const ok = SetForegroundWindow(h)
  if (attached) AttachThreadInput(me, fgThread, false)
  return ok
}

// ---- keyboard shortcuts (for Discord's Toggle Mute / Toggle Deafen keybinds) ----
const keybd_event = user32.func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr_t extra)')
const KEYUP = 0x0002
const VK_CONTROL = 0x11, VK_SHIFT = 0x10, VK_MENU = 0x12

const PUNCT = { Backquote: 0xc0, Minus: 0xbd, Equal: 0xbb, BracketLeft: 0xdb, BracketRight: 0xdd, Semicolon: 0xba, Quote: 0xde, Comma: 0xbc, Period: 0xbe, Slash: 0xbf, Backslash: 0xdc, Space: 0x20 }

// A KeyboardEvent.code ("KeyM", "Digit5", "F9", "Numpad3"...) to a Windows virtual-key code, or null if unsupported.
function codeToVk(code) {
  if (typeof code !== 'string') return null
  let m
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1].charCodeAt(0)
  if ((m = /^Digit([0-9])$/.exec(code))) return m[1].charCodeAt(0)
  if ((m = /^F([1-9]|1[0-9]|2[0-4])$/.exec(code))) return 0x70 + Number(m[1]) - 1
  if ((m = /^Numpad([0-9])$/.exec(code))) return 0x60 + Number(m[1])
  return PUNCT[code] ?? null
}

const validCombo = (c) => !!c && typeof c === 'object' && codeToVk(c.code) !== null &&
  [c.ctrl, c.shift, c.alt].every((v) => typeof v === 'boolean')

// Presses a saved combo: modifiers down, key down and up, modifiers up. Returns false if the combo is not valid.
// Discord (and games) read keys by scan code and need to see the key held for a moment, so each press carries the
// key's scan code and is held about 70 ms, with the modifiers pressed just before and released just after.
const MapVirtualKeyW = user32.func('uint32 __stdcall MapVirtualKeyW(uint32 code, uint32 type)')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const press = (vk, up) => keybd_event(vk, MapVirtualKeyW(vk, 0) & 0xff, up ? KEYUP : 0, 0)
async function sendCombo(c) {
  if (!validCombo(c)) return false
  const vk = codeToVk(c.code)
  const mods = [c.ctrl && VK_CONTROL, c.shift && VK_SHIFT, c.alt && VK_MENU].filter(Boolean)
  mods.forEach((k) => press(k, false))
  if (mods.length) await sleep(20)
  press(vk, false)
  await sleep(70)
  press(vk, true)
  if (mods.length) await sleep(20)
  mods.reverse().forEach((k) => press(k, true))
  return true
}

// Win + one key, for Windows' own panels (A = quick settings, N = notification centre).
const VK_LWIN = 0x5b
function pressWinKey(vk) {
  keybd_event(VK_LWIN, 0, 0, 0)
  keybd_event(vk, 0, 0, 0)
  keybd_event(vk, 0, KEYUP, 0)
  keybd_event(VK_LWIN, 0, KEYUP, 0)
}

const foregroundWindow = () => Number(GetForegroundWindow()) || 0
module.exports = { foregroundWindow, closeWindow, focusWindow, pressWinKey, codeToVk, validCombo, sendCombo }
