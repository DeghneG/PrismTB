import { useEffect, useState } from 'react'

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
  const [s, setS] = useState({ theme: 'dark', accent: '#7cc4ff', city: '', pins: null, cityLat: null, cityLon: null, reserveSpace: true, skin: 'none', bars: 'all', discordKeys: { mute: null, deafen: null }, hideTaskbar: false, startAtLogin: false, style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false, showWeather: true, showSystem: true, showMusic: true })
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
  const [audio, setAudio] = useState({ volume: 50, muted: false })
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
    p.getAudio().then((a) => a && !dead && setAudio(a))
    return () => { dead = true; clearInterval(t) }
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
    if (active === 'quick') window.prism?.getAudio().then((a) => a && setAudio(a))
  }, [active])

  const setVolume = (v) => { setAudio((a) => ({ ...a, volume: v, muted: false })); window.prism?.setVolume(v).then((a) => a && setAudio(a)); window.prism?.setMute(false) }
  const setMute = (m) => { setAudio((a) => ({ ...a, muted: m })); window.prism?.setMute(m).then((a) => a && setAudio(a)) }
  return { tray: { net, audio, battery, chevron }, setVolume, setMute }
}
