import { useCallback, useEffect, useState } from 'react'
import { nextScene } from './scenes.js'

// In the browser preview (no Electron), fall back to demo data so the UI is still viewable.
const demoWindows = [
  { id: 1, title: 'Documents', name: 'File Explorer', exe: 'C:\\Windows\\explorer.exe' },
  { id: 2, title: 'New Tab', name: 'Chrome', exe: 'C:\\chrome.exe' },
  { id: 3, title: 'App.jsx', name: 'Code', exe: 'C:\\Code.exe' },
  { id: 4, title: 'Mockup', name: 'Figma', exe: 'C:\\figma.exe' },
]

export function useLive() {
  const [stats, setStats] = useState({ cpu: 0, ram: 0 })
  const [wins, setWins] = useState({ windows: window.prism ? [] : demoWindows, activeId: window.prism ? null : 3 })
  const [np, setNp] = useState(window.prism ? null : { title: 'Demo track', artist: 'Demo artist', status: 'Playing' })

  useEffect(() => {
    const p = window.prism
    if (!p) return
    const offs = [p.onStats(setStats), p.onWindows(setWins), p.onNowPlaying(setNp)]
    return () => offs.forEach((o) => o())
  }, [])
  return { stats, wins, np }
}

export function useSettings() {
  const [s, setS] = useState({ theme: 'dark', accent: '#7cc4ff', city: '', pins: null, cityLat: null, cityLon: null, reserveSpace: true, skin: 'none', bars: 'all', discordKeys: { mute: null, deafen: null }, micKey: { ctrl: true, alt: true, shift: false, code: 'KeyM' }, sceneKey: { ctrl: true, alt: true, shift: false, code: 'KeyS' }, gamingAccent: '#39ff88', pet: 'prism', petNames: {}, workPicks: { clock: true, focus: true, notes: true, windows: true }, workNotes: '', hideTaskbar: false, startAtLogin: false, style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false, showWeather: true, showSystem: true, showMusic: true, showExtras: true })
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('prism-settings') || 'null')
      if (saved) setS((x) => ({ ...x, ...saved }))
    } catch {}
    window.prism?.getSettings().then((v) => setS((x) => ({ ...x, ...v })))
  }, [])
  const update = (patch) => {
    setS((x) => {
      const n = { ...x, ...patch }
      try { localStorage.setItem('prism-settings', JSON.stringify(n)) } catch {}
      return n
    })
    window.prism?.setSettings(patch)
  }
  return [s, update]
}

// Countdown timers from the search box. The main process owns them; this only shows them and ticks once a second.
export function useTimers() {
  const [timers, setTimers] = useState([])
  const [done, setDone] = useState(null) // the timer that just finished, shown on the bar for a few seconds
  const [, tick] = useState(0)
  useEffect(() => {
    const p = window.prism
    if (!p?.onTimers) return
    p.getTimers?.().then((l) => Array.isArray(l) && setTimers(l))
    const offs = [
      p.onTimers((l) => Array.isArray(l) && setTimers(l)),
      p.onTimerDone((t) => { setDone(t); setTimeout(() => setDone((d) => (d && d.id === t.id ? null : d)), 9000) }),
    ]
    return () => offs.forEach((o) => o())
  }, [])
  useEffect(() => {
    if (!timers.length) return
    const i = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(i)
  }, [timers.length])
  return { timers, done, dismiss: () => setDone(null), cancel: (id) => window.prism?.cancelTimer(id) }
}

export function useWeather(city, lat, lon) {
  const [w, setW] = useState(null)
  useEffect(() => {
    if (!city || !window.prism) { setW(null); return }
    let dead = false
    const go = () => window.prism.getWeather({ name: city, lat, lon }).then((r) => !dead && setW(r))
    go()
    const t = setInterval(go, 15 * 60 * 1000)
    return () => { dead = true; clearInterval(t) }
  }, [city, lat, lon])
  return w
}

export function useTray(active) {
  const [net, setNet] = useState({ type: 'none', name: '...', connected: false })
  const [audio, setAudio] = useState({ volume: 50, muted: false, micPresent: !window.prism, micMuted: false }) // the website's sample bar shows a microphone too
  const [battery, setBattery] = useState(null)
  const [chevron, setChevron] = useState(!window.prism) // demo preview shows it; Electron asks Windows

  useEffect(() => {
    let dead = false, bat
    const sync = () => !dead && bat && setBattery({ level: bat.level, charging: bat.charging })
    // Chromium reports a fake full battery on desktops, so ask Windows whether one exists.
    const present = window.prism ? window.prism.hasBattery() : Promise.resolve(false)
    present.then((yes) => yes && navigator.getBattery?.()).then((b) => {
      if (!b) return
      bat = b; sync()
      ;['levelchange', 'chargingchange'].forEach((e) => b.addEventListener(e, sync))
    }).catch(() => {})
    return () => { dead = true }
  }, [])

  useEffect(() => {
    const p = window.prism
    if (!p) { setNet({ type: 'wifi', name: 'Demo network', connected: true }); return }
    let dead = false
    const go = () => p.getNet().then((n) => !dead && setNet(n))
    go()
    const t = setInterval(go, 15000)
    p.getAudio().then((a) => a && !dead && setAudio((x) => ({ ...x, ...a })))
    const off = p.onAudio?.((a) => !dead && a && setAudio((x) => ({ ...x, ...a }))) // the helper reports every few seconds, and after the shortcut
    return () => { dead = true; clearInterval(t); off && off() }
  }, [])

  // Windows hides its ^ when there are no hidden icons (or on Windows 11), so mirror that.
  useEffect(() => {
    const p = window.prism
    if (!p?.hasTrayChevron) return
    let dead = false
    const go = () => p.hasTrayChevron().then((v) => !dead && setChevron(!!v))
    go()
    const t = setInterval(go, 30000)
    return () => { dead = true; clearInterval(t) }
  }, [])

  // Refresh volume whenever the quick panel opens (it may have changed elsewhere).
  useEffect(() => {
    if (active === 'quick') window.prism?.getAudio().then((a) => a && setAudio((x) => ({ ...x, ...a })))
  }, [active])

  const setVolume = (v) => { setAudio((a) => ({ ...a, volume: v, muted: false })); window.prism?.setVolume(v).then((a) => a && setAudio((x) => ({ ...x, ...a }))); window.prism?.setMute(false) }
  const setMute = (m) => { setAudio((a) => ({ ...a, muted: m })); window.prism?.setMute(m).then((a) => a && setAudio((x) => ({ ...x, ...a }))) }
  const setMicMute = (m) => { setAudio((a) => ({ ...a, micMuted: m })); window.prism?.setMicMute(m).then((a) => a && setAudio((x) => ({ ...x, ...a }))) }
  return { tray: { net, audio, battery, chevron }, setVolume, setMute, setMicMute }
}

// The scene (Default / Gaming / Work). It always starts on Default and is never saved, so a restart is a fresh start.
// The main process is told so it only reads GPU, ping or the clipboard while they are needed.
export function useScene(enabled) {
  const [scene, setSceneState] = useState('default')
  const setScene = useCallback((id) => { setSceneState(id); window.prism?.setScene?.(id) }, [])
  useEffect(() => (enabled ? window.prism?.onSceneCycle?.(() => setSceneState((cur) => { const n = nextScene(cur); window.prism?.setScene?.(n); return n })) : undefined), [enabled])
  return [scene, setScene]
}

// GPU load and ping, read by the main process every few seconds while the Gaming scene is on.
export function useGameStats(active) {
  const [g, setG] = useState({ gpu: null, ping: null })
  useEffect(() => (active ? window.prism?.onGameStats?.((v) => v && setG({ gpu: v.gpu, ping: v.ping })) : undefined), [active])
  return g
}

// The game being played right now (found by the games tracker) and since when. A short pause (alt-tab, a loading screen
// that is not full-screen) does not end the session; half a minute without the game does.
export function useGameSession(active, graceMs = 30000) {
  const [s, setS] = useState({ game: null, since: 0 })
  useEffect(() => {
    if (!active || !window.prism?.onGamePlaying) { setS({ game: null, since: 0 }); return undefined }
    let off = null, timer = null, dead = false
    const set = (g) => {
      if (g) { clearTimeout(timer); timer = null; setS((x) => (x.game && x.game.id === g.id ? x : { game: g, since: Date.now() })) }
      else if (!timer) timer = setTimeout(() => { timer = null; setS({ game: null, since: 0 }) }, graceMs)
    }
    window.prism.getPlaying?.().then((g) => !dead && g && set(g))
    off = window.prism.onGamePlaying((g) => set(g))
    return () => { dead = true; clearTimeout(timer); off && off() }
  }, [active, graceMs])
  return s
}

// The last few things copied, kept in memory only while the Work scene is on.
export function useClip(active) {
  const [list, setList] = useState([])
  useEffect(() => {
    if (!active) { setList([]); return undefined }
    window.prism?.getClip?.().then((l) => Array.isArray(l) && setList(l))
    return window.prism?.onClip?.((l) => Array.isArray(l) && setList(l))
  }, [active])
  return list
}
