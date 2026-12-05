// Builds the glass look from theme + user options.
// Baseline (opacity 70) reproduces the spec's glass exactly; the slider scales alpha around it.
const BASE = {
  dark:  { top: [48, 54, 76], bottom: [22, 26, 42], a: [0.6, 0.7] },
  light: { top: [255, 255, 255], bottom: [238, 243, 255], a: [0.8, 0.7] },
}

export const SKINS = [['none', 'Default'], ['mono-black', 'Mono Black'], ['mono-white', 'Mono White'], ['camo', 'Camo'], ['retro-8bit', 'Retro 8-bit'], ['christmas', 'Christmas']]
const SKIN_IDS = [...SKINS.map(([id]) => id), 'esports'] // 'esports' belongs to the Gaming scene and is not in the picker

export const DEFAULT_LOOK = { theme: 'dark', accent: '#7cc4ff', style: 'islands', opacity: 70, blur: 40, uiScale: 1 }

// opts.zoom === false: leave the page zoom alone (the website zooms only the demo bar)
export function applyLook(s, opts = {}) {
  // A theme that no longer exists (an old saved "retro") falls back to dark.
  const themeName = BASE[s.theme] ? s.theme : 'dark'
  const t = BASE[themeName]
  const k = (Number(s.opacity) || 0) / 70
  const al = t.a.map((a) => Math.max(0, Math.min(1, a * k)).toFixed(3))
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`
  // opts.target: scope the look to one element (several bars on one page); default is the whole page
  const root = opts.target || document.documentElement
  root.dataset.theme = themeName
  // A skin brings its own colours; it works with all three styles (Islands, Bar, Clear).
  const skin = SKIN_IDS.includes(s.skin) && s.skin !== 'none' ? s.skin : null
  if (skin) root.dataset.skin = skin; else delete root.dataset.skin
  root.dataset.style = s.style || 'islands'
  root.dataset.reduceMotion = String(!!s.reduceMotion)
  if (skin) {
    ;['--accent', '--glass'].forEach((p) => root.style.removeProperty(p)) // the skin's own CSS supplies them
    if (skin === 'esports') root.style.setProperty('--neon', s.accent); else root.style.removeProperty('--neon') // the Gaming look takes its colour from the accent
    root.style.setProperty('--blur', `${Math.max(0, Number(s.blur) || 0)}px`)
    root.style.setProperty('--skin-op', String(Math.max(0, Math.min(1, (Number(s.opacity) || 0) / 100)).toFixed(3))) // Glass opacity fades the skin's paint: 100 = as designed
  } else {
    root.style.removeProperty('--skin-op'); root.style.removeProperty('--neon')
    root.style.setProperty('--accent', s.accent)
    root.style.setProperty('--glass', `linear-gradient(180deg, ${rgba(t.top, al[0])}, ${rgba(t.bottom, al[1])})`)
    root.style.setProperty('--blur', `${Math.max(0, Number(s.blur) || 0)}px`)
  }
  if (opts.zoom !== false && !opts.target) root.style.zoom = String(Number(s.uiScale) || 1)
}
