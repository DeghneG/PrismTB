// Scenes: Default is your own setup; Gaming and Work change the look and what the bar shows while they are on.
// A scene never overwrites your saved settings: it only lays its choices over them, so switching back restores everything.
export const SCENES = [
  { id: 'default', name: 'Default', hint: 'Your own setup' },
  { id: 'gaming', name: 'Gaming', hint: 'Neon look, PC stats, ping, games' },
  { id: 'work', name: 'Work', hint: 'Clock, focus timer, notes, windows' },
]

export const WORK_ITEMS = [
  { id: 'clock', name: 'Clock, date and calendar' },
  { id: 'focus', name: 'Focus timer' },
  { id: 'notes', name: 'Quick notes' },
  { id: 'windows', name: 'Window switcher and clipboard' },
]
export const DEFAULT_WORK_PICKS = { clock: true, focus: true, notes: true, windows: true }

export const nextScene = (id) => { const i = SCENES.findIndex((s) => s.id === id); return i < 0 ? 'gaming' : SCENES[(i + 1) % SCENES.length].id }

// The settings a scene lays over the saved ones.
export function sceneLook(id, base = {}) {
  if (id === 'gaming') return { skin: 'esports', opacity: 100, accent: base.gamingAccent || '#39ff88', showWeather: false, showSystem: true }
  if (id === 'work') return { showWeather: false }
  return {}
}
