// Makes the Windows key open PrismTB's Start menu instead of Windows' own, with a low-level keyboard hook.
// Win on its own (pressed and released with nothing in between) opens PrismTB's Start. Win+anything else (Win+E,
// Win+D, Win+Tab...) still works: the held Win key is handed to Windows the moment a second key arrives.
const koffi = require('koffi')

const user32 = koffi.load('user32.dll')
const KBD = koffi.struct('WK_KBDLLHOOKSTRUCT', { vkCode: 'uint32', scanCode: 'uint32', flags: 'uint32', time: 'uint32', extra: 'uintptr_t' })
const HOOKPROC = koffi.proto('intptr_t __stdcall WK_HOOKPROC(int code, uintptr_t wParam, void *lParam)')
const SetWindowsHookExW = user32.func('uintptr_t __stdcall SetWindowsHookExW(int id, WK_HOOKPROC *fn, uintptr_t mod, uint32 thread)')
const UnhookWindowsHookEx = user32.func('bool __stdcall UnhookWindowsHookEx(uintptr_t h)')
const CallNextHookEx = user32.func('intptr_t __stdcall CallNextHookEx(uintptr_t h, int code, uintptr_t wParam, void *lParam)')
const keybd_event = user32.func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr_t extra)')

const GetAsyncKeyState = user32.func('int16 __stdcall GetAsyncKeyState(int vk)')
const GetKeyState = user32.func('int16 __stdcall GetKeyState(int vk)')
const ToUnicodeEx = user32.func('int __stdcall ToUnicodeEx(uint32 vk, uint32 scan, uint8 *state, _Out_ uint16_t *buf, int n, uint32 flags, uintptr_t layout)')
const GetKeyboardLayout = user32.func('uintptr_t __stdcall GetKeyboardLayout(uint32 thread)')

const WH_KEYBOARD_LL = 13
const WM_KEYDOWN = 0x100, WM_SYSKEYDOWN = 0x104, WM_KEYUP = 0x101, WM_SYSKEYUP = 0x105
const LLKHF_EXTENDED = 0x01, LLKHF_INJECTED = 0x10
const VK_LWIN = 0x5b, VK_RWIN = 0x5c
const KEYEVENTF_EXTENDEDKEY = 1

let hook = 0, cb = null

// Typing right after a lone Win press: the keys land in the old app until PrismTB's window has focus, so they are
// held back here and handed to the Start menu (endCapture) once its search box is ready.
let capturing = false, typed = '', swallowed = new Set(), captureTimer = null
function beginCapture() {
  capturing = true; typed = ''; swallowed = new Set()
  clearTimeout(captureTimer)
  captureTimer = setTimeout(() => { capturing = false }, 900)
}
function endCapture() {
  capturing = false; clearTimeout(captureTimer)
  const t = typed; typed = ''
  return t
}
function charFor(k) {
  const state = new Uint8Array(256)
  const shift = GetAsyncKeyState(0x10) & 0x8000
  if (shift) state[0x10] = 0x80
  if (GetKeyState(0x14) & 1) state[0x14] = 1
  const buf = new Uint16Array(8)
  const n = ToUnicodeEx(k.vkCode, k.scanCode, state, buf, 8, 0, GetKeyboardLayout(0))
  return n > 0 ? String.fromCharCode(...buf.subarray(0, n)) : ''
}

// shouldHandle(): false while a full-screen game is in front, so the game keeps its Windows key.
function start(onStart, shouldHandle = () => true) {
  if (hook) return true
  let winDown = false, winVk = 0, combo = false
  cb = koffi.register((code, wParam, lParam) => {
    try {
      if (code === 0 && lParam) {
        const k = koffi.decode(lParam, KBD)
        const down = wParam === WM_KEYDOWN || wParam === WM_SYSKEYDOWN, up = wParam === WM_KEYUP || wParam === WM_SYSKEYUP
        if (!(k.flags & LLKHF_INJECTED)) {
          if (up && swallowed.has(k.vkCode)) { swallowed.delete(k.vkCode); return 1 }
          if (capturing && down && !winDown) {
            const ctrl = GetAsyncKeyState(0x11) & 0x8000, alt = GetAsyncKeyState(0x12) & 0x8000
            if (k.vkCode === 0x08) { typed = typed.slice(0, -1); swallowed.add(k.vkCode); return 1 }
            const ch = ctrl || alt ? '' : charFor(k)
            if (ch && ch >= ' ' && ch !== '\x7f') { typed += ch; swallowed.add(k.vkCode); return 1 }
            if (![0x10, 0x11, 0x12, 0xa0, 0xa1, 0xa2, 0xa3, 0xa4, 0xa5, 0x14].includes(k.vkCode)) capturing = false // Esc, Enter, arrows...: not ours
          }
          const isWin = k.vkCode === VK_LWIN || k.vkCode === VK_RWIN
          if (isWin && down) {
            if (!winDown && shouldHandle()) { winDown = true; winVk = k.vkCode; combo = false }
            if (winDown) return 1 // hold it back until we know whether it is a lone press
          } else if (isWin && up && winDown) {
            winDown = false
            if (combo) return CallNextHookEx(hook, code, wParam, lParam) // its partner key already went through
            beginCapture()
            setImmediate(() => { try { onStart() } catch { /* never break typing */ } })
            return 1
          } else if (down && winDown && !combo) {
            // Win+key: give Windows the Win key first, then this key.
            combo = true
            keybd_event(winVk, 0, winVk === VK_RWIN ? KEYEVENTF_EXTENDEDKEY : 0, 0)
            keybd_event(k.vkCode, k.scanCode & 0xff, (k.flags & LLKHF_EXTENDED) ? KEYEVENTF_EXTENDEDKEY : 0, 0)
            return 1
          }
        }
      }
    } catch { /* fall through to Windows */ }
    return CallNextHookEx(hook, code, wParam, lParam)
  }, koffi.pointer(HOOKPROC))
  hook = SetWindowsHookExW(WH_KEYBOARD_LL, cb, 0, 0)
  if (!hook) { koffi.unregister(cb); cb = null; return false }
  return true
}

function stop() {
  if (hook) { try { UnhookWindowsHookEx(hook) } catch {} hook = 0 }
  if (cb) { try { koffi.unregister(cb) } catch {} cb = null }
}

module.exports = { start, stop, endCapture }
