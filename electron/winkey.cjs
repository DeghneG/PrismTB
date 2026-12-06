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

const WH_KEYBOARD_LL = 13
const WM_KEYDOWN = 0x100, WM_SYSKEYDOWN = 0x104, WM_KEYUP = 0x101, WM_SYSKEYUP = 0x105
const LLKHF_EXTENDED = 0x01, LLKHF_INJECTED = 0x10
const VK_LWIN = 0x5b, VK_RWIN = 0x5c
const KEYEVENTF_EXTENDEDKEY = 1

let hook = 0, cb = null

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
          const isWin = k.vkCode === VK_LWIN || k.vkCode === VK_RWIN
          if (isWin && down) {
            if (!winDown && shouldHandle()) { winDown = true; winVk = k.vkCode; combo = false }
            if (winDown) return 1 // hold it back until we know whether it is a lone press
          } else if (isWin && up && winDown) {
            winDown = false
            if (combo) return CallNextHookEx(hook, code, wParam, lParam) // its partner key already went through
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

module.exports = { start, stop }
