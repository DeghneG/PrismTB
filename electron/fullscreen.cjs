// Finds app windows that the general window finder (get-windows) deliberately skips: it requires a title bar or
// a popup flag. Games such as League of Legends use a borderless full-monitor window, and its lobby client draws its
// own frame (class RCLIENT), so neither ever appeared as a running app. Two kinds are added here:
//   - a window that covers a whole monitor, and
//   - a frameless, titled, normal-sized (or minimized) top-level window.
const koffi = require('koffi')
const { screen } = require('electron')
const path = require('path')

const RECT = koffi.struct('FS_RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const WNDENUMPROC = koffi.proto('bool __stdcall FS_WNDENUMPROC(uintptr_t hwnd, intptr_t lparam)')
const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')
const dwmapi = koffi.load('dwmapi.dll')

const EnumWindows = user32.func('bool __stdcall EnumWindows(FS_WNDENUMPROC *cb, intptr_t lparam)')
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(uintptr_t h)')
const IsWindowEnabled = user32.func('bool __stdcall IsWindowEnabled(uintptr_t h)')
const IsIconic = user32.func('bool __stdcall IsIconic(uintptr_t h)')
const GetWindow = user32.func('uintptr_t __stdcall GetWindow(uintptr_t h, uint32 cmd)')
const GetWindowLongW = user32.func('int32 __stdcall GetWindowLongW(uintptr_t h, int index)')
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(uintptr_t h, _Out_ FS_RECT *r)')
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(uintptr_t h, _Out_ uint16_t *buf, int n)')
const GetClassNameW = user32.func('int __stdcall GetClassNameW(uintptr_t h, _Out_ uint16_t *buf, int n)')
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(uintptr_t h, _Out_ uint32 *pid)')
const DwmGetWindowAttribute = dwmapi.func('int __stdcall DwmGetWindowAttribute(uintptr_t h, uint32 attr, _Out_ int32 *val, uint32 size)')
const OpenProcess = kernel32.func('uintptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)')
const CloseHandle = kernel32.func('bool __stdcall CloseHandle(uintptr_t h)')
const QueryFullProcessImageNameW = kernel32.func('bool __stdcall QueryFullProcessImageNameW(uintptr_t proc, uint32 flags, _Out_ uint16_t *buf, _Inout_ uint32 *size)')

const GWL_STYLE = -16, GWL_EXSTYLE = -20
const WS_CHILD = 0x40000000, WS_EX_TOOLWINDOW = 0x80, GW_OWNER = 4
const DWMWA_CLOAKED = 14
const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000

// The desktop itself and the shell are full-screen windows too: never list them.
const SHELL_CLASSES = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'XamlExplorerHostIslandWindow', 'MultitaskingViewFrame', 'ForegroundStaging', 'TaskSwitcherWnd', 'Windows.UI.Core.CoreWindow'])

// Windows some games and input methods create that cover the screen but are not the game itself.
const HELPER_TITLES = /^(D3DProxyWindow|Default IME|MSCTFIME UI|GDI\+ Window)/i

const text = (buf, n) => String.fromCharCode(...buf.subarray(0, Math.max(0, n)))

function monitorRects() {
  return screen.getAllDisplays().map((d) => screen.dipToScreenRect(null, d.bounds))
}

function exePath(pid) {
  const h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
  if (!h) return null
  try {
    const buf = new Uint16Array(1024)
    const size = [1024]
    return QueryFullProcessImageNameW(h, 0, buf, size) ? text(buf, size[0]) : null
  } finally { CloseHandle(h) }
}

// Returns [{ id, title, name, exe, fullscreen }] (fullscreen: covers a whole monitor) for visible windows that cover a whole monitor, excluding the given pids.
function fullscreenWindows(excludePids = []) {
  const monitors = monitorRects()
  const skip = new Set(excludePids)
  const found = []
  const cb = koffi.register((hwnd) => {
    try {
      if (!IsWindowVisible(hwnd) || !IsWindowEnabled(hwnd)) return true
      const style = GetWindowLongW(hwnd, GWL_STYLE), ex = GetWindowLongW(hwnd, GWL_EXSTYLE)
      if ((style & WS_CHILD) || (ex & WS_EX_TOOLWINDOW) || GetWindow(hwnd, GW_OWNER)) return true
      const r = {}
      if (!GetWindowRect(hwnd, r)) return true
      const covers = monitors.some((m) => r.left <= m.x + 2 && r.top <= m.y + 2 && r.right >= m.x + m.width - 2 && r.bottom >= m.y + m.height - 2)
      const w = r.right - r.left, h = r.bottom - r.top
      const minimized = !!IsIconic(hwnd)
      // frameless but real: big enough to be an app window (or minimized, when its rectangle is icon-sized)
      const frameless = minimized || (w >= 360 && h >= 240)
      if (!covers && !frameless) return true
      const cloaked = [0]
      DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, cloaked, 4)
      if (cloaked[0]) return true
      const cls = new Uint16Array(256); const cn = GetClassNameW(hwnd, cls, 256)
      if (SHELL_CLASSES.has(text(cls, cn))) return true
      const pid = [0]; GetWindowThreadProcessId(hwnd, pid)
      if (!pid[0] || skip.has(pid[0])) return true
      const title = new Uint16Array(256); const tn = GetWindowTextW(hwnd, title, 256)
      const windowTitle = text(title, tn)
      if (!covers && !windowTitle.trim()) return true // an untitled frameless window is almost always a helper
      if (HELPER_TITLES.test(windowTitle)) return true
      const exe = exePath(pid[0])
      if (!exe) return true
      if (/[\\/]explorer\.exe$/i.test(exe)) return true // shell panels, not File Explorer: real folder windows come from the normal finder
      // Label: the program's file name, unless that is a code-style identifier ("LeagueClientUx") and the window's
      // own title is short and readable ("League of Legends").
      const base = path.basename(exe, path.extname(exe))
      const t = windowTitle.trim()
      const name = !/\s/.test(base) && t && t.length <= 30 ? t : base
      found.push({ id: Number(hwnd), title: windowTitle, name, exe, fullscreen: covers })
    } catch {}
    return true
  }, koffi.pointer(WNDENUMPROC))
  try { EnumWindows(cb, 0) } finally { koffi.unregister(cb) }
  return found
}

// The program in front, if it covers a whole monitor with no title bar (a game, or a video in full screen): the rectangle
// of that monitor in physical pixels, else null. A maximized normal window has a title bar, so it never counts.
const GetForegroundWindow = user32.func('uintptr_t __stdcall GetForegroundWindow()')
const WS_CAPTION = 0xc00000
function fullscreenForeground(ownPids = []) {
  try {
    const hwnd = GetForegroundWindow()
    if (!hwnd || !IsWindowVisible(hwnd)) return null
    const cls = new Uint16Array(256); const cn = GetClassNameW(hwnd, cls, 256)
    if (SHELL_CLASSES.has(text(cls, cn))) return null
    const pid = [0]; GetWindowThreadProcessId(hwnd, pid)
    if (!pid[0] || ownPids.includes(pid[0])) return null
    if ((GetWindowLongW(hwnd, GWL_STYLE) & WS_CAPTION) === WS_CAPTION) return null
    const r = {}
    if (!GetWindowRect(hwnd, r)) return null
    return monitorRects().find((m) => r.left <= m.x + 2 && r.top <= m.y + 2 && r.right >= m.x + m.width - 2 && r.bottom >= m.y + m.height - 2) || null
  } catch { return null }
}

// explorer.exe also owns invisible shell windows titled "Windows Explorer"; only these classes are real folder windows.
function isFolderWindow(hwnd) {
  try { const cls = new Uint16Array(256); const n = GetClassNameW(Number(hwnd), cls, 256); return /^(CabinetWClass|ExploreWClass)$/.test(text(cls, n)) } catch { return false }
}

module.exports = { fullscreenForeground, isFolderWindow, fullscreenWindows, HELPER_TITLES }
