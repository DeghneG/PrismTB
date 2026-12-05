// Keeps the games shelf: which games exist (found by the launchers, added by hand, or noticed while you play),
// and how long each has been played. Time only counts while PrismTB is running, from the day it was installed.
// Free of Electron so tests can drive it with a fake clock and made-up windows.
const fs = require('fs')
const path = require('path')
const { gameFromExe, matchGame, hash, lc, prettyName } = require('./gamefinder.cjs')

const DETECT_AFTER_MS = 2 * 60 * 1000 // a full-screen program this long is probably a game
const FORGET_AFTER_MS = 12 * 1000 // ...unless it goes away: the count starts over
const MAX_STEP_MS = 10 * 1000 // never credit more than this per check (sleeping PC, long stall)
const NEW_SESSION_MS = 60 * 1000 // away this long = the next time you play is a new session

// Programs that are often full-screen without being games.
const NOT_GAMES = new RegExp('(^|\\\\)(' + [
  'chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi', 'iexplore', 'vlc', 'mpv', 'potplayer\\w*', 'wmplayer', 'netflix', 'spotify',
  'teams', 'ms-teams', 'zoom', 'slack', 'discord', 'code', 'cursor', 'devenv', 'rider64', 'idea64', 'pycharm64', 'powerpnt', 'winword', 'excel',
  'onenote', 'outlook', 'obs64', 'obs32', 'streamlabs\\w*', 'mstsc', 'vmware\\w*', 'virtualbox\\w*', 'vmconnect', 'parsec\\w*', 'anydesk',
  'teamviewer', 'citrix\\w*', 'explorer', 'photoshop', 'illustrator', 'premiere\\w*', 'afterfx', 'blender', 'figma', 'notion', 'obsidian',
  'steamwebhelper', 'steam', 'epicgameslauncher', 'riotclientux', 'riotclientservices', 'leagueclientux', 'battle\\.net', 'claude',
].join('|') + ')\\.exe$', 'i')
const SYSTEM_PATH = /\\windows\\|\\windowsapps\\/i

function emptyData() { return { version: 1, played: {}, manual: [], auto: [], hidden: [] } }

// deps: { file, now }
function createGameStore(deps = {}) {
  let data = emptyData(), timer = null
  try {
    const j = JSON.parse(fs.readFileSync(deps.file, 'utf8'))
    if (j && typeof j === 'object') {
      if (j.played && typeof j.played === 'object') for (const [k, v] of Object.entries(j.played)) if (v && Number.isFinite(v.seconds)) data.played[k] = { name: String(v.name || ''), seconds: Math.max(0, v.seconds), lastPlayed: Number(v.lastPlayed) || 0, sessions: Number(v.sessions) || 0, lastSeen: Number(v.lastSeen) || 0 }
      const entries = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x.exe === 'string' && x.exe && typeof x.name === 'string') : [])
      data.manual = entries(j.manual).map((x) => ({ exe: x.exe, name: x.name }))
      data.auto = entries(j.auto).map((x) => ({ exe: x.exe, name: x.name }))
      data.hidden = Array.isArray(j.hidden) ? j.hidden.filter((x) => typeof x === 'string') : []
    }
  } catch { /* nothing saved yet, or damaged: start empty */ }

  const flush = () => {
    clearTimeout(timer); timer = null
    if (!deps.file) return
    try {
      fs.mkdirSync(path.dirname(deps.file), { recursive: true })
      const tmp = deps.file + '.tmp'
      fs.writeFileSync(tmp, JSON.stringify(data))
      fs.renameSync(tmp, deps.file) // a crash mid-write never leaves half a file
    } catch { /* still works from memory */ }
  }
  const saveSoon = (ms = 30000) => { if (timer) return; timer = setTimeout(flush, ms); if (timer.unref) timer.unref() }
  return { file: deps.file, data: () => data, flush, saveSoon }
}

// deps: { store, games: () => discovered games, now }
function createTracker(deps) {
  const now = deps.now || (() => Date.now())
  const store = deps.store
  const d = () => store.data()
  const candidates = new Map() // exe (lowercase) -> { since, lastSeen, name }
  let last = null, running = new Set()

  const allGames = () => {
    const hidden = new Set(d().hidden)
    const mine = [...d().manual.map((g) => gameFromExe({ ...g, source: 'manual' })), ...d().auto.map((g) => gameFromExe({ ...g, source: 'auto' }))]
    const seen = new Set()
    return [...deps.games(), ...mine].filter((g) => !hidden.has(g.id) && !seen.has(g.id) && seen.add(g.id))
  }

  function credit(game, dt, t) {
    const r = (d().played[game.id] ??= { name: game.name, seconds: 0, lastPlayed: 0, sessions: 0, lastSeen: 0 })
    r.name = game.name
    r.seconds += dt / 1000
    if (t - r.lastSeen > NEW_SESSION_MS) r.sessions++
    r.lastSeen = r.lastPlayed = t
  }

  // windows: [{ exe, name, fullscreen }] as seen right now. Call every couple of seconds.
  function tick(windows) {
    const t = now()
    const dt = last == null ? 0 : Math.min(Math.max(0, t - last), MAX_STEP_MS)
    last = t
    const list = allGames()
    const playing = new Map(), added = []
    const hidden = new Set(d().hidden)
    const seen = new Set()
    for (const w of windows || []) {
      if (!w || typeof w.exe !== 'string' || !w.exe) continue
      const g = matchGame(list, w.exe)
      if (g) { playing.set(g.id, g); continue }
      const key = lc(w.exe)
      if (!w.fullscreen || NOT_GAMES.test(key) || SYSTEM_PATH.test(key) || hidden.has('auto:' + hash(w.exe))) continue
      seen.add(key)
      let c = candidates.get(key)
      if (!c || t - c.lastSeen > FORGET_AFTER_MS) c = { since: t, lastSeen: t, name: w.name }
      c.lastSeen = t
      candidates.set(key, c)
      if (t - c.since >= DETECT_AFTER_MS) {
        candidates.delete(key)
        const name = (w.name && w.name.trim()) || prettyName(w.exe)
        d().auto.push({ exe: w.exe, name })
        const game = gameFromExe({ exe: w.exe, name, source: 'auto' })
        d().played[game.id] = { name, seconds: (t - c.since) / 1000, lastPlayed: t, sessions: 1, lastSeen: t } // the time already spent counts
        added.push(game); playing.set(game.id, game)
        store.saveSoon(2000)
      }
    }
    for (const [k, c] of candidates) if (!seen.has(k) && t - c.lastSeen > FORGET_AFTER_MS) candidates.delete(k)
    for (const g of playing.values()) if (!added.includes(g)) credit(g, dt, t)
    running = new Set(playing.keys())
    if (playing.size) store.saveSoon()
    return { playing: [...running], added }
  }

  // What the shelf shows: everything known, the most recently played first, then the unplayed by name.
  function shelf() {
    return allGames().map((g) => {
      const r = d().played[g.id]
      return { id: g.id, name: g.name, source: g.source, exe: g.exe || (g.match && g.match.exe) || null, seconds: r ? Math.round(r.seconds) : 0, lastPlayed: r ? r.lastPlayed : 0, sessions: r ? r.sessions : 0, running: running.has(g.id), hasCover: !!g.cover }
    }).sort((a, b) => (b.lastPlayed - a.lastPlayed) || a.name.localeCompare(b.name))
  }

  const find = (id) => allGames().find((g) => g.id === id) || null

  function addManual(exe, name) {
    if (typeof exe !== 'string' || !/\.exe$/i.test(exe)) return null
    const g = gameFromExe({ exe, name: (name && String(name).trim()) || prettyName(exe), source: 'manual' })
    if (!d().manual.some((m) => gameFromExe({ ...m, source: 'manual' }).id === g.id)) d().manual.push({ exe, name: g.name })
    d().hidden = d().hidden.filter((h) => h !== g.id)
    store.saveSoon(1000)
    return g.id
  }

  // Taking a game off the shelf. One you added by hand is forgotten; the others are hidden (the launcher still has them).
  function remove(id) {
    const g = find(id)
    if (!g) return false
    if (g.source === 'manual') {
      d().manual = d().manual.filter((m) => gameFromExe({ ...m, source: 'manual' }).id !== id)
      const auto = 'auto:' + hash(g.exe) // and it must not come back as a "detected" game
      if (!d().hidden.includes(auto)) d().hidden.push(auto)
    }
    else { d().auto = d().auto.filter((m) => gameFromExe({ ...m, source: 'auto' }).id !== id); if (!d().hidden.includes(id)) d().hidden.push(id) }
    store.saveSoon(1000)
    return true
  }

  return { tick, shelf, find, addManual, remove, isRunning: (id) => running.has(id), allGames }
}

module.exports = { createGameStore, createTracker, NOT_GAMES, DETECT_AFTER_MS }
