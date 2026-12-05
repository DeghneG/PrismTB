// 24x24 stroke icon paths. Swap for @fluentui/react-icons later.
export const SYS = [
  { id: 'start', label: 'Start', d: 'M3.5 3.5h8v8h-8zM12.5 3.5h8v8h-8zM3.5 12.5h8v8h-8zM12.5 12.5h8v8h-8z', fill: true },
  { id: 'search', label: 'Search', d: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM21 21l-5-5' },
  { id: 'taskview', label: 'Task View', d: 'M3 5h13v11H3zM8 19h13V9' },
  { id: 'widgets', label: 'Widgets', d: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5' },
]

// `match` is tested against the lowercase exe file name of running windows.
export const APPS = [
  { id: 'explorer', label: 'File Explorer', g1: '#fde68a', g2: '#f59e0b', match: /^explorer\.exe$/, d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  { id: 'browser', label: 'Browser', g1: '#5eead4', g2: '#0284c7', match: /^(chrome|msedge|firefox|brave|opera|vivaldi)\.exe$/, d: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z' },
  { id: 'code', label: 'Code Editor', g1: '#7aa2ff', g2: '#2a3fd6', match: /^(code|cursor|antigravity.*|devenv|idea64|webstorm64|pycharm64|sublime_text)\.exe$/, d: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
  { id: 'design', label: 'Design', g1: '#d8b4fe', g2: '#7c3aed', match: /^(figma|photoshop|illustrator|canva|affinity.*|blender)\.exe$/, d: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' },
  { id: 'terminal', label: 'Terminal', g1: '#52525b', g2: '#18181b', match: /^(windowsterminal|wt|cmd|powershell|pwsh|conhost)\.exe$/, d: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM7 10l3 2-3 2M12 15h4' },
  { id: 'music', label: 'Music', g1: '#86efac', g2: '#16a34a', match: /^(spotify|applemusic|itunes|vlc|musicbee)\.exe$/, d: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0z' },
  { id: 'settings', label: 'Settings', g1: '#cbd5e1', g2: '#475569', match: /^systemsettings\.exe$/, d: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4' },
]

export const ACCENTS = ['#7cc4ff', '#ff8fb1', '#9be564', '#ffb454']

const EXTRA_GRADIENTS = [
  ['#fda4af', '#e11d48'], ['#fdba74', '#ea580c'], ['#a5b4fc', '#4f46e5'],
  ['#67e8f9', '#0891b2'], ['#f0abfc', '#c026d3'], ['#bef264', '#65a30d'],
]

export const exeName = (p) => (p || '').split(/[\\/]/).pop().toLowerCase()

// The dock's pinned list. null (never customized) means the built-in defaults; any array is the user's own.
// Entries: { id, builtin: true } for the built-in apps, or { id, label, exe, lnk? } for apps the user pinned.
export const defaultPins = () => APPS.map((a) => ({ id: a.id, builtin: true }))
export const customPinId = (exe) => 'c:' + (exe || '').toLowerCase()

// Build the dock model from the pinned list + live windows.
// Unpinned running apps are appended as "extras" (those can be pinned).
export function buildDock(windows, activeId, pins) {
  const list = Array.isArray(pins) ? pins : defaultPins()
  const used = new Set()
  const take = (match) => {
    const ws = windows.filter((w) => !used.has(w.id) && match(w))
    ws.forEach((w) => used.add(w.id))
    return ws
  }
  const pinned = list.map((pin) => {
    if (pin.builtin) {
      const base = APPS.find((a) => a.id === pin.id)
      if (!base) return null
      const ws = take((w) => base.match.test(exeName(w.exe)))
      return { ...base, pinned: true, windows: ws, running: ws.length > 0, active: ws.some((w) => w.id === activeId) }
    }
    const exe = (pin.exe || '').toLowerCase()
    // A program can run from another folder than the one pinned (Discord and Slack keep each version in its own
    // folder, and their shortcut points at an updater): match the exact path, then the file name, then the app's name.
    const file = exeName(exe), label = (pin.label || '').trim().toLowerCase()
    const generic = !file || /^(update|setup|launcher|squirrel).exe$/.test(file)
    const ws = take((w) => {
      const we = (w.exe || '').toLowerCase()
      if (exe && we === exe) return true
      if (!generic && exeName(we) === file) return true
      return !!label && (w.name || '').trim().toLowerCase() === label
    })
    return {
      id: pin.id, label: pin.label, exe: pin.exe, lnk: pin.lnk, pinned: true, custom: true,
      iconPath: pin.exe || pin.lnk, letter: (pin.label || '?')[0].toUpperCase(),
      windows: ws, running: ws.length > 0, active: ws.some((w) => w.id === activeId),
    }
  }).filter(Boolean)
  const byExe = new Map()
  windows.filter((w) => !used.has(w.id)).forEach((w) => {
    const k = exeName(w.exe)
    if (!byExe.has(k)) byExe.set(k, [])
    byExe.get(k).push(w)
  })
  const extras = [...byExe.entries()].slice(0, 6).map(([k, ws]) => ({
    id: 'x:' + k, label: ws[0].name || k, letter: (ws[0].name || k)[0].toUpperCase(), exe: ws[0].exe, iconPath: ws[0].exe,
    windows: ws, running: true, active: ws.some((w) => w.id === activeId), extra: true,
  }))
  return { pinned, extras }
}
