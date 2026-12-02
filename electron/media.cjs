// Media keys (play/pause, next, previous): Windows sends them to whichever app is the current media session,
// the same one the Now playing chip shows.
const koffi = require('koffi')
const user32 = koffi.load('user32.dll')
const keybd_event = user32.func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr_t extra)')
const KEYS = { prev: 0xb1, playpause: 0xb3, next: 0xb0 }
function mediaKey(which) {
  const vk = KEYS[which]
  if (!vk) return
  keybd_event(vk, 0, 0, 0)
  keybd_event(vk, 0, 2, 0) // KEYEVENTF_KEYUP
}
module.exports = { mediaKey }
