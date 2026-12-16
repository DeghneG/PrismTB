const { app, BrowserWindow, screen, ipcMain, shell, desktopCapturer, nativeImage, powerMonitor, globalShortcut, Notification, dialog, clipboard } = require('electron')
const appbar = require('./appbar.cjs')
const { createSelfHeal } = require('./selfheal.cjs')
const { startFailsafe } = require('./failsafe.cjs')
const { createAudio } = require('./audio.cjs')
const { comboToAccelerator } = require('./hotkey.cjs')
const scenes = require('./scenes.cjs')
const { createTimers } = require('./timers.cjs')
const { createRates } = require('./rates.cjs')
const { discoverGames } = require('./gamefinder.cjs')
const { createGameStore, createTracker } = require('./gametracker.cjs')
const taskbar = require('./taskbar.cjs')
const tray = require('./tray.cjs')
const { initUpdater } = require('./updater.cjs')
const { extractIcon } = require('./icons.cjs')
const { fullscreenWindows, isFolderWindow, HELPER_TITLES } = require('./fullscreen.cjs')
const { foregroundWindow, closeWindow, focusWindow, pressWinKey, sendCombo } = require('./winctl.cjs')

// The GPU runs in its own process, so a graphics reset (common right after login) can't stall the whole app.
// If the bar still won't draw, PrismTB relaunches itself once with --prismtb-software: drawing without the GPU.
const SOFTWARE = process.argv.includes('--prismtb-software')
if (SOFTWARE) app.disableHardwareAcceleration()
// Memory: make V8 favor small heaps.
app.commandLine.appendSwitch('js-flags', '--lite-mode --max-old-space-size=48')
const path = require('path')
const fs = require('fs')
const os = require('os')

// Keep settings in the same folder for dev runs and installed builds (and for old installs), whatever the app is named.
app.setPath('userData', path.join(app.getPath('appData'), 'prismtb'))
// Files inside the .asar archive can't be read by other programs (PowerShell); packaged builds unpack them beside it.
const unpacked = (p) => p.replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`)
// The small compiled helpers (electron/helpers/*.cs); null when they were not built, and PrismTB falls back to PowerShell.
const helperExe = (name) => { const p = unpacked(path.join(__dirname, 'helpers', 'bin', name)); return fs.existsSync(p) ? p : null }
const { execFile, spawn } = require('child_process')

// One full-width transparent window along the bottom; empty areas are click-through.
// Tall enough to host popups (settings, start menu, previews) above the dock.
const BAR_HEIGHT = 520

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json')
const DEFAULTS = { theme: 'dark', accent: '#7cc4ff', city: '', cityLat: null, cityLon: null, reserveSpace: true, skin: 'none', bars: 'all', discordKeys: { mute: null, deafen: null }, micKey: { ctrl: true, alt: true, shift: false, code: 'KeyM' }, sceneKey: { ctrl: true, alt: true, shift: false, code: 'KeyS' }, gamingAccent: '#39ff88', pet: 'prism', petNames: {}, workPicks: { clock: true, focus: true, notes: true, windows: true }, workNotes: '', pins: null, hideTaskbar: false, taskbarRestoreTo: null, taskbarWindowHidden: false,
  startAtLogin: false, style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false, showWeather: true, showSystem: true, showMusic: true, showExtras: true }

function loadSettings() {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8').replace(/^﻿/, '')) }
    if (s.theme !== 'dark' && s.theme !== 'light') s.theme = 'dark' // the old Retro theme was removed
    if (!['none', 'mono-black', 'mono-white', 'camo', 'retro-8bit', 'christmas'].includes(s.skin)) s.skin = 'none'
    return s
  }
  catch { return { ...DEFAULTS } }
}
function saveSettings(s) {
  try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)) } catch {}
}

// ---------- system stats ----------
let lastCpu = os.cpus()
function sampleStats() {
  const cur = os.cpus()
  let idle = 0, total = 0
  cur.forEach((c, i) => {
    const p = lastCpu[i]
    for (const k in c.times) total += c.times[k] - p.times[k]
    idle += c.times.idle - p.times.idle
  })
  lastCpu = cur
  const cpu = total ? Math.round((1 - idle / total) * 100) : 0
  const ram = Math.round((1 - os.freemem() / os.totalmem()) * 100)
  return { cpu, ram }
}

// ---------- running windows ----------
let gameTracker = null // the games shelf's play-time counter (created once the app is ready)
let notifyPlaying = () => {} // tells the bar which game is being played (set once the bars exist)
let liveWindowIds = new Set() // windows from the latest sample: only these may be focused or closed from the bar
const knownExes = new Set() // only exes seen in the live window list may have their icon read
let getWindows
// While a full-screen game is in front, the bar on that monitor disappears (like the Windows taskbar does) and
// can never catch the mouse or take focus: a scroll or a click on it would pull the game out of full screen.
let gameInFront = false
function applyGameFront(rect) {
  let any = false
  for (const [id, w] of barWindows) {
    if (w.isDestroyed()) continue
    const d = displayById(id)
    let covered = false
    if (rect && d) { const m = screen.dipToScreenRect(null, d.bounds); covered = Math.abs(m.x - rect.x) <= 2 && Math.abs(m.y - rect.y) <= 2 && Math.abs(m.width - rect.width) <= 2 }
    any = any || covered
    if (!!w.__covered === covered) continue
    w.__covered = covered
    try { w.webContents.send('quiet', covered); w.setOpacity(covered ? 0 : 1); w.setFocusable(!covered); if (covered) w.setIgnoreMouseEvents(true) } catch { /* window going away */ }
  }
  gameInFront = any
}
async function sampleWindows() {
  try {
    getWindows ??= await import('get-windows')
    const [list, active] = await Promise.all([getWindows.openWindows(), getWindows.activeWindow()])
    const ownPid = process.pid
list.forEach((w) => w.owner?.path && knownExes.add(w.owner.path))
    const windows = list
      .filter((w) => w.owner?.path && w.owner.processId !== ownPid && !HELPER_TITLES.test(w.title || '') && (!/[\\/]explorer\.exe$/i.test(w.owner.path) || isFolderWindow(w.id)))
      .map((w) => ({ id: w.id, title: w.title, name: w.owner.name, exe: w.owner.path }))
    // Full-screen games (League of Legends and similar) have no title bar, so the finder above skips them.
    for (const w of fullscreenWindows([ownPid])) {
      const seen = windows.find((x) => x.id === w.id)
      if (seen) { seen.fullscreen = w.fullscreen; continue }
      knownExes.add(w.exe)
      windows.push(w)
    }
    try { if (gameTracker) notifyPlaying(gameTracker.tick(windows).playing) } catch { /* the shelf is a bonus: never break the window list */ }
    liveWindowIds = new Set(windows.map((w) => Number(w.id)))
    return { windows, activeId: active?.id ?? null }
  } catch (e) {
    return { windows: [], activeId: null }
  }
}

// ---------- now playing (Windows media session) ----------
const NP_SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $t) { $m = $asTask.MakeGenericMethod($t); $x = $m.Invoke($null, @($op)); $x.Wait(-1) | Out-Null; $x.Result }
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$s = $mgr.GetCurrentSession()
if ($null -eq $s) { '{}'; exit }
$p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
$st = $s.GetPlaybackInfo().PlaybackStatus.ToString()
$key = "$($p.Title)|$($p.Artist)"
$art = $null
# The album cover is only fetched when the track changed (the app passes the last track in NP_LAST).
if ($p.Thumbnail -and $key -ne $env:NP_LAST) {
  try {
    $rs = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    $asStream = ([System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IInputStream' })[0]
    $ms = New-Object System.IO.MemoryStream
    $asStream.Invoke($null, @($rs)).CopyTo($ms)
    if ($ms.Length -gt 0 -and $ms.Length -lt 4000000) { $art = [Convert]::ToBase64String($ms.ToArray()) }
  } catch {}
}
$pos = 0; $dur = 0
try { $tl = $s.GetTimelineProperties(); $dur = [int]($tl.EndTime.TotalSeconds - $tl.StartTime.TotalSeconds); $pp = $tl.Position.TotalSeconds; if ($st -eq 'Playing') { $pp += ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds }; if ($pp -lt 0) { $pp = 0 }; if ($dur -gt 0 -and $pp -gt $dur) { $pp = $dur }; $pos = [int]$pp } catch {}
@{ title = $p.Title; artist = $p.Artist; status = $st; key = $key; art = $art; pos = $pos; dur = $dur } | ConvertTo-Json -Compress
`
// Play/pause/next/previous go straight to the same media session the chip shows. A helper PowerShell is kept running
// while the card is in use (starting one takes about a second), and exits after a minute of no use.
const NP_HELPER = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($op, $t) { $m = $asTask.MakeGenericMethod($t); $x = $m.Invoke($null, @($op)); $x.Wait(-1) | Out-Null; $x.Result }
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
while ($true) {
  $l = [Console]::In.ReadLine()
  if ($null -eq $l) { break }
  try {
    $s = $mgr.GetCurrentSession()
    if ($s) {
      $op = $null
      if ($l -eq 'playpause') { $op = $s.TryTogglePlayPauseAsync() } elseif ($l -eq 'next') { $op = $s.TrySkipNextAsync() } elseif ($l -eq 'prev') { $op = $s.TrySkipPreviousAsync() }
      if ($op) { Await $op ([bool]) | Out-Null }
    }
  } catch {}
}
`
let npHelper = null, npHelperIdle = null
function npHelperProc() {
  if (!npHelper || npHelper.killed || npHelper.exitCode !== null) {
    const file = path.join(app.getPath('temp'), 'prismtb-media-helper.ps1')
    fs.writeFileSync(file, NP_HELPER)
    npHelper = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] })
    npHelper.on('error', () => { npHelper = null })
    npHelper.stdin.on('error', () => {})
  }
  clearTimeout(npHelperIdle)
  npHelperIdle = setTimeout(() => { try { npHelper && npHelper.stdin.end() } catch { /* already gone */ } npHelper = null }, 60000)
  return npHelper
}
let npCover = { key: null, url: null } // the cover is small-ified once per track
function sampleNowPlaying() {
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', NP_SCRIPT], { windowsHide: true, timeout: 8000, env: { ...process.env, NP_LAST: npCover.key || '' } }, (err, out) => {
      if (err) return resolve(null)
      try {
        const r = JSON.parse(out.trim() || '{}')
        if (r.key) {
          if (r.key !== npCover.key) {
            let url = null
            if (r.art) { try { const img = nativeImage.createFromBuffer(Buffer.from(r.art, 'base64')); if (!img.isEmpty()) url = 'data:image/jpeg;base64,' + img.resize({ width: 140, height: 140, quality: 'best' }).toJPEG(88).toString('base64') } catch { /* no cover */ } }
            npCover = { key: r.key, url }
          }
          r.art = npCover.url
          delete r.key
        }
        resolve(r)
      } catch { resolve(null) }
    })
  })
}

// ---------- weather (Open-Meteo, only queried with the city the user typed) ----------
const WMO = (c) => c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Overcast' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : 'Storm'
let geoCache = {}
// place: { name, lat?, lon? }. With coordinates (picked from suggestions) no name lookup is needed.
async function sampleWeather(place) {
  const name = place && place.name
  if (!name) return null
  try {
    let { lat, lon } = place
    let label = name
    if (typeof lat !== 'number' || typeof lon !== 'number') {
      if (!geoCache[name]) {
        const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`)).json()
        if (!g.results?.length) return { error: 'City not found' }
        geoCache[name] = g.results[0]
      }
      lat = geoCache[name].latitude; lon = geoCache[name].longitude; label = geoCache[name].name
    }
    const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`)).json()
    return { temp: Math.round(w.current.temperature_2m), text: WMO(w.current.weather_code), city: label }
  } catch { return { error: 'Offline' } }
}

// City suggestions for the settings box (the partial text typed is sent to Open-Meteo's geocoder).
async function searchCities(q) {
  const text = typeof q === 'string' ? q.trim().slice(0, 60) : ''
  if (text.length < 2) return []
  try {
    const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&name=${encodeURIComponent(text)}`)).json()
    return (g.results || []).map((r) => ({
      name: r.name, region: r.admin1 || '', country: r.country || '', lat: r.latitude, lon: r.longitude,
    }))
  } catch { return [] }
}

// ---------- bar windows: one transparent, click-through window along the bottom of each monitor ----------
const barWindows = new Map() // display id -> BrowserWindow
const reserveHeightDip = () => Math.round(52 * (Number(settings.uiScale) || 1))
const displayById = (id) => screen.getAllDisplays().find((d) => d.id === id)
function wantedDisplays() {
  return settings.bars === 'primary' ? [screen.getPrimaryDisplay()] : screen.getAllDisplays()
}
function barBoundsFor(d) {
  const b = d.bounds
  return { x: b.x, y: b.y + b.height - BAR_HEIGHT, width: b.width, height: BAR_HEIGHT }
}

// Windows may clamp a bar into the reduced work area after we reserve space; pin each to its true screen bottom.
let pinTimer = null
function pinWindows() {
  for (const [id, w] of barWindows) {
    const d = displayById(id)
    if (!d || w.isDestroyed()) continue
    const want = barBoundsFor(d), got = w.getBounds()
    if (got.x === want.x && got.y === want.y && got.width === want.width && got.height === want.height) continue
    w.setBounds(want)
  }
}
// Windows can nudge windows several times after the work area changes, so re-check until they stop moving.
function schedulePin() {
  clearTimeout(pinTimer)
  pinTimer = setTimeout(pinWindows, 120)
}

function createBarWindow(d) {
  const w = new BrowserWindow({
    ...barBoundsFor(d),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true },
  })
  w.__born = Date.now()
  w.setAlwaysOnTop(true, 'screen-saver')
  w.setIgnoreMouseEvents(true, { forward: true })
  w.on('move', schedulePin)
  w.on('resize', schedulePin)
  // The bar only ever shows its own page: no pop-up windows, no navigating away to anything else.
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  w.on('blur', () => { if (!w.isDestroyed()) w.webContents.send('blur') })
  w.on('unresponsive', () => { if (selfHeal) { selfHeal.setHealth(false, 'window unresponsive'); setTimeout(() => selfHeal.checkBars('window unresponsive'), 3000) } })
  w.webContents.on('render-process-gone', () => { if (selfHeal) { selfHeal.setHealth(false, 'bar page gone'); setTimeout(() => selfHeal.rebuildBars('bar page gone'), 500) } })
  // Closing any bar (Alt+F4, taskkill) quits PrismTB so the stock taskbar comes back; syncBars closes windows quietly.
  w.on('closed', () => { if (!w.quietClose) app.quit() })
  if (process.env.VITE_DEV) w.loadURL('http://localhost:5173')
  else w.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  return w
}

let selfHeal = null // created once the app is ready (selfheal.cjs)

// Make the set of bar windows match the monitors (and the "Show bar on" setting).
function syncBars() {
  const want = wantedDisplays(), ids = new Set(want.map((d) => d.id))
  for (const [id, w] of [...barWindows]) {
    if (ids.has(id) && !w.isDestroyed()) continue
    try { appbar.release(w) } catch {}
    w.quietClose = true
    if (!w.isDestroyed()) w.destroy()
    barWindows.delete(id)
  }
  for (const d of want) if (!barWindows.has(d.id)) barWindows.set(d.id, createBarWindow(d))
  applyReserve()
  pinWindows()
  applyTaskbar()
}

function applyReserve() {
  for (const [id, w] of barWindows) {
    const d = displayById(id)
    if (!d || w.isDestroyed()) continue
    try {
      if (settings.reserveSpace) appbar.reserve(w, d, reserveHeightDip())
      else appbar.release(w)
    } catch (e) { console.error('appbar failed', e.message) }
  }
}

// ---------- app icons ----------
// getFileIcon on a .lnk often returns the generic "shortcut" picture. Prefer the shortcut's own .ico, then the
// icon of the program it launches, and only fall back to the shortcut file itself.
const expandEnv = (p) => (p || '').replace(/%([^%]+)%/g, (_, k) => process.env[k] || process.env[k.toUpperCase()] || '%' + k + '%')
const iconCache = new Map()

// Windows' blank placeholder for programs with no embedded icon (what getFileIcon returns for them).
let genericExeUrl = null
async function isGenericExeIcon(img) {
  if (!genericExeUrl) {
    try { genericExeUrl = (await app.getFileIcon(path.join(os.tmpdir(), '__prismtb_none__.exe'), { size: 'large' })).toDataURL() } catch { genericExeUrl = '' }
  }
  return !!genericExeUrl && img.toDataURL() === genericExeUrl
}

// Apps like VS Code forks and Chrome ship "<name>.VisualElementsManifest.xml" next to the exe, naming the logo
// Windows uses for the app's tile. Use that logo when the exe itself has no icon.
function manifestLogo(exe) {
  try {
    const dir = path.dirname(exe)
    const xml = fs.readFileSync(path.join(dir, path.basename(exe, path.extname(exe)) + '.VisualElementsManifest.xml'), 'utf8')
    for (const attr of ['Square44x44Logo', 'Square70x70Logo', 'Square150x150Logo']) {
      const hit = new RegExp(attr + '\\s*=\\s*["\']([^"\']+)["\']', 'i').exec(xml)
      if (!hit) continue
      const file = path.join(dir, hit[1].replace(/\\/g, path.sep))
      if (fs.existsSync(file)) return file
    }
  } catch {}
  return null
}

// Start Menu entries that are Windows shell items rather than files carry no readable icon; map the well-known ones.
const SHELL_ICONS = {
  'control panel': () => [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'control.exe'), 0],
  'windows media player': () => [path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Media Player', 'wmplayer.exe'), 0],
  'run': () => [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'shell32.dll'), 24],
  'computer': () => [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'shell32.dll'), 15],
}

// ---------- Microsoft Store / packaged apps (Claude, Spotify, Calculator...) ----------
// They have no Start Menu shortcut file, so they are read from Windows' own app list instead.
const STORE_PREFIX = 'shell:AppsFolder\\'
const STORE_RE = /^shell:AppsFolder\\[\w.\-]+![\w.\-]+$/ // what a packaged-app launch address looks like
const storeLogos = new Map() // launch address -> logo file
const storePlates = new Map() // launch address -> tile colour (#rrggbb) the logo is meant to sit on
// Many Store logos are a white shape meant for a coloured tile (Spotify): lay the logo over that colour.
function onPlate(img, hex) {
  const mm = /^#([0-9a-f]{6})$/i.exec(hex || '')
  if (!mm) return img
  const n = parseInt(mm[1], 16), R = (n >> 16) & 255, G = (n >> 8) & 255, B = n & 255
  const { width, height } = img.getSize()
  const buf = Buffer.from(img.toBitmap()) // BGRA, premultiplied
  for (let i = 0; i < buf.length; i += 4) {
    const k = 1 - buf[i + 3] / 255
    buf[i] = Math.min(255, Math.round(buf[i] + B * k)); buf[i + 1] = Math.min(255, Math.round(buf[i + 1] + G * k)); buf[i + 2] = Math.min(255, Math.round(buf[i + 2] + R * k)); buf[i + 3] = 255
  }
  return nativeImage.createFromBitmap(buf, { width, height })
}
let storeAppsPromise = null
function loadStoreApps() {
  storeAppsPromise ??= new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', unpacked(path.join(__dirname, 'storeapps.ps1'))],
      { windowsHide: true, timeout: 20000, maxBuffer: 4 * 1024 * 1024 }, (err, out) => {
        try {
          const rows = JSON.parse(out.trim() || '[]')
          const list = (Array.isArray(rows) ? rows : [rows]).filter((r) => r && r.name && r.appId).map((r) => {
            const p = STORE_PREFIX + r.appId
            if (r.logo) storeLogos.set(p, r.logo)
            if (r.plate) storePlates.set(p, r.plate)
            return { name: r.name, path: p }
          })
          resolve(list)
        } catch { resolve([]) }
      })
  })
  return storeAppsPromise
}
const openStoreApp = (p) => { if (STORE_RE.test(p)) execFile('explorer.exe', [p], { windowsHide: true }, () => {}) }

async function resolveIcon(p) {
  if (iconCache.has(p)) return iconCache.get(p)
  const done = (img) => { const url = img.toDataURL(); iconCache.set(p, url); return url }
  if (p.startsWith(STORE_PREFIX)) {
    const logo = storeLogos.get(p)
    if (logo && fs.existsSync(logo)) {
      try { const img = nativeImage.createFromPath(logo); if (!img.isEmpty()) return done(onPlate(img.resize({ width: 32, height: 32, quality: 'best' }), storePlates.get(p))) } catch {}
    }
    return null
  }

  // 1. Where does this icon live? A shortcut can name its own icon (a file and an index inside it),
  //    otherwise use the program it launches. A plain program path is its own icon source.
  let own = null, ownIndex = 0, target = null
  if (p.toLowerCase().endsWith('.lnk')) {
    let info = null
    try { info = shell.readShortcutLink(p) } catch {}
    own = expandEnv(info && info.icon) || null
    ownIndex = (info && info.iconIndex) || 0
    target = expandEnv(info && info.target) || null
  } else {
    target = p
  }

  // 2. Read the real artwork straight from the file's resources (works for .ico, .exe, .dll, .cpl and any index).
  //    Windows' getFileIcon hands back a blank placeholder for many programs, so this goes first.
  const direct = []
  if (own && fs.existsSync(own)) direct.push([own, ownIndex])
  if (target && fs.existsSync(target) && /\.(exe|dll|cpl|scr)$/i.test(target)) direct.push([target, 0])
  for (const [file, index] of direct) {
    const img = extractIcon(file, index, 32)
    if (img) return done(img)
  }

  const known = SHELL_ICONS[path.basename(p, '.lnk').toLowerCase()]
  if (p.toLowerCase().endsWith('.lnk') && known) {
    const [file, index] = known()
    if (fs.existsSync(file)) { const img = extractIcon(file, index, 32); if (img) return done(img) }
  }

  // 3. Fallbacks for files with no icon resource.
  const logo = target && /\.exe$/i.test(target) ? manifestLogo(target) : null
  const sources = []
  if (own && fs.existsSync(own) && /\.ico$/i.test(own)) sources.push({ ico: own })
  if (target && fs.existsSync(target)) sources.push({ exe: target })
  const generic = [] // placeholder icons, kept only as a last resort
  for (const s of sources) {
    try {
      if (s.ico) {
        const img = nativeImage.createFromPath(s.ico).resize({ width: 32, height: 32, quality: 'best' })
        if (!img.isEmpty()) return done(img)
      } else {
        const img = await app.getFileIcon(s.exe, { size: 'large' })
        if (img.isEmpty()) continue
        if (!/\.exe$/i.test(s.exe) || !(await isGenericExeIcon(img))) return done(img)
        generic.push(img)
      }
    } catch {}
    if (logo && generic.length) break // the exe is icon-less: go straight to its tile logo
  }
  if (logo) {
    try {
      const img = nativeImage.createFromPath(logo)
      if (!img.isEmpty()) return done(img.resize({ width: 32, height: 32, quality: 'best' }))
    } catch {}
  }
  // Only Windows' blank placeholder is left (a broken shortcut or a program with no artwork): report no icon
  // so the UI shows a clean lettered tile instead of a generic document picture.
  return null
}

// ---------- installed apps (Start Menu shortcuts) ----------
const knownApps = new Set()
let appsCache = null
function walk(dir, out) {
  let entries
  try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.toLowerCase().endsWith('.lnk')) out.push(p)
  }
}
function scanApps() {
  if (appsCache) return appsCache
  const roots = [
    path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  ]
  const files = []
  roots.forEach((r) => walk(r, files))
  const byName = new Map()
  for (const p of files) {
    const name = path.basename(p, '.lnk')
    if (name.startsWith('.') || /uninstall|readme|help|documentation|license/i.test(name)) continue
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), { name, path: p })
  }
  appsCache = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
  appsCache.forEach((a) => knownApps.add(a.path))
  return appsCache
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()

// ---------- startup timeline and failsafe ----------
const healLog = () => path.join(app.getPath('userData'), 'selfheal.log')
const heartbeatFile = () => path.join(app.getPath('userData'), 'heartbeat')
// One line per startup step, with the time since PrismTB started and since Windows started, to see how fast it comes up.
function timeline(step) {
  try {
    const f = healLog()
    try { if (fs.statSync(f).size > 256 * 1024) fs.renameSync(f, f + '.old') } catch { /* no log yet */ }
    fs.appendFileSync(f, new Date().toISOString() + ' startup +' + process.uptime().toFixed(1) + 's (PC up ' + Math.round(os.uptime()) + 's): ' + step + '\n')
  } catch { /* no log */ }
}
if (gotLock) timeline('launched' + (SOFTWARE ? ' in software drawing mode' : ''))
// A separate, tiny helper brings the Windows taskbar back if PrismTB exits, crashes or freezes (see failsafe.ps1).
// It lives outside PrismTB on purpose: a frozen or killed PrismTB can't restore anything itself.
if (gotLock) {
  try {
    const p = startFailsafe({ exe: helperExe('failsafe.exe'), script: unpacked(path.join(__dirname, 'failsafe.ps1')), parentPid: process.pid, heartbeat: heartbeatFile(), settings: settingsFile(), log: healLog() })
    p.on('error', () => timeline('failsafe helper could not start'))
  } catch (e) { timeline('failsafe helper could not start: ' + e.message) }
}
// Opening PrismTB again (Start menu, shortcut) while it runs shows its settings, so the click visibly does something.
// Wait a moment: the launch itself steals focus, which would close the panel straight away.
app.on('second-instance', () => setTimeout(() => { const w = [...barWindows.values()].find((b) => !b.isDestroyed()); if (w) { w.webContents.send('open-settings'); w.focus(); w.webContents.focus() } }, 700))

let settings
// Opt-in: auto-hide the original taskbar. 'taskbarRestoreTo' is a marker saved to disk while we
// are holding the taskbar hidden, so a crash can be repaired on the next launch.
let taskbarWatch = null
let barsOk = false // true while the self-checks see the bars answering and drawing
let taskbarHold = false // true while the hidden-icons flyout needs the taskbar window to exist
function restoreTaskbar() {
  clearInterval(taskbarWatch); taskbarWatch = null
  try { if (settings.taskbarWindowHidden) taskbar.setWindowsHidden(false) } catch (e) { console.error('taskbar show failed', e.message) }
  try { if (settings.taskbarRestoreTo === false) taskbar.setAutoHide(false) } catch (e) { console.error('taskbar restore failed', e.message) }
  if (settings.taskbarRestoreTo !== null || settings.taskbarWindowHidden) {
    settings.taskbarRestoreTo = null
    settings.taskbarWindowHidden = false
    saveSettings(settings)
  }
}
function applyTaskbar() {
  try {
    if (!settings.hideTaskbar) return restoreTaskbar()
    if (!barsOk) return // the Windows taskbar stays until PrismTB's bar has actually drawn
    if (settings.taskbarRestoreTo === null && !taskbar.isAutoHide()) {
      settings.taskbarRestoreTo = false // it was NOT auto-hide before us; remember that
    }
    if (!settings.taskbarWindowHidden) { // marker first, so a crash right after still gets repaired on next launch
      settings.taskbarWindowHidden = true
      saveSettings(settings)
    }
    taskbar.setAutoHide(true)
    taskbar.setHidden('primary', true)
    // Other monitors' stock taskbars are only hidden when PrismTB draws its own bar there.
    taskbar.setHidden('secondary', settings.bars !== 'primary')
    // Windows re-shows the taskbar after explorer restarts or when an app flashes; keep it hidden.
    if (!taskbarWatch) taskbarWatch = setInterval(() => {
      try {
        if (taskbarHold || !barsOk) return
        if (taskbar.anyVisible('primary')) taskbar.setHidden('primary', true)
        if (settings.bars !== 'primary' && taskbar.anyVisible('secondary')) taskbar.setHidden('secondary', true)
      } catch {}
    }, 1000)
  } catch (e) { console.error('taskbar hide failed', e.message) }
}

// Start with Windows: registers (or removes) a per-user login item. Opt-in.
function applyLogin() {
  try {
    app.setLoginItemSettings({
      openAtLogin: !!settings.startAtLogin,
      path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, // the portable build runs from a temp folder
      args: app.isPackaged ? [] : [app.getAppPath()], // dev checkouts launch electron with the project folder
    })
  } catch (e) { console.error('login item failed', e.message) }
}

app.whenReady().then(() => {
  settings = loadSettings()

  ipcMain.on('set-ignore-mouse', (e, ignore) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && !w.__covered) w.setIgnoreMouseEvents(ignore, { forward: true }) })
  ipcMain.handle('settings:get', () => settings)
  ipcMain.handle('settings:set', (_e, patch) => { settings = { ...settings, ...patch }; saveSettings(settings); if ('bars' in patch) syncBars(); else if ('reserveSpace' in patch || 'uiScale' in patch) { applyReserve(); schedulePin() } if ('hideTaskbar' in patch) applyTaskbar(); if ('startAtLogin' in patch) applyLogin(); if ('micKey' in patch || 'sceneKey' in patch) registerMicKeyFn(); return settings })
  let thumbCache = { at: 0, map: {} }
  ipcMain.handle('thumbs', async (_e, ids) => {
    // Capturing every window is costly: reuse a recent capture when it already covers the request.
    const wantIds = (Array.isArray(ids) ? ids : []).map(Number)
    if (Date.now() - thumbCache.at < 4000 && wantIds.every((i) => i in thumbCache.map)) {
      return Object.fromEntries(wantIds.map((i) => [i, thumbCache.map[i]]))
    }
    try {
      const want = new Set((Array.isArray(ids) ? ids : []).map((i) => 'window:' + Number(i) + ':0'))
      const srcs = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 352, height: 212 }, fetchWindowIcons: false })
      const out = {}
      for (const sr of srcs) if (want.has(sr.id) && !sr.thumbnail.isEmpty()) out[Number(sr.id.split(':')[1])] = 'data:image/jpeg;base64,' + sr.thumbnail.toJPEG(70).toString('base64')
      thumbCache = { at: Date.now(), map: out }
      return out
    } catch { return {} }
  })
  ipcMain.handle('weather', (_e, place) => sampleWeather(place))
  ipcMain.handle('geocode', (_e, q) => searchCities(q))
  ipcMain.on('focus', (_e, hwnd) => focusWindow(hwnd))
  // Discord's own global keybinds do the work: the saved combo is pressed for you. The renderer only says which one.
  ipcMain.on('discord:toggle', (_e, which) => {
    if (which !== 'mute' && which !== 'deafen') return
    sendCombo(settings.discordKeys && settings.discordKeys[which])
  })
  ipcMain.on('window:close', (_e, hwnd) => { if (liveWindowIds.has(Number(hwnd))) closeWindow(hwnd) })
  ipcMain.on('launch', (_e, target) => {
    if (typeof target !== 'string' || !target) return
    // Only launch from the fixed launcher map defined below.
    if (target === 'taskview') { // Win+Tab, once: opening it through explorer.exe made it flash open and shut
      if (Date.now() - lastTaskView > 900) { lastTaskView = Date.now(); pressWinKey(0x09) }
      return
    }
    const cmd = LAUNCHERS[target]
    if (cmd) spawn('cmd.exe', ['/c', 'start', '', ...cmd], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
  })
  ipcMain.on('quit', () => app.quit())
  ipcMain.on('media:key', async (_e, which) => {
    if (which === 'warm') { try { npHelperProc() } catch { /* no helper */ } return }
    if (!['playpause', 'next', 'prev'].includes(which)) return
    try { npHelperProc().stdin.write(which + '\n') } catch { try { require('./media.cjs').mediaKey(which) } catch { /* no media keys */ } }
    // show the new state now instead of at the next 15 s check
    for (const wait of [350, 1200]) { await new Promise((r) => setTimeout(r, wait)); push('nowplaying', await sampleNowPlaying()) }
  })
  const updater = initUpdater((st) => barWindows.forEach((w) => { if (!w.isDestroyed()) w.webContents.send('update', st) }))
  ipcMain.handle('update:get', () => updater.get())
  ipcMain.handle('update:check', () => updater.check())
  ipcMain.on('update:install', () => updater.install())

  // ----- Start menu / search -----
  ipcMain.handle('apps:list', async () => {
    const files = scanApps()
    const store = await loadStoreApps()
    const have = new Set(files.map((a) => a.name.toLowerCase()))
    const extra = store.filter((a) => !have.has(a.name.toLowerCase()))
    extra.forEach((a) => knownApps.add(a.path))
    return [...files, ...extra].sort((a, b) => a.name.localeCompare(b.name))
  })
  ipcMain.handle('exe:icon', async (_e, p) => {
    const pinned = new Set((settings.pins || []).flatMap((e) => [e.exe, e.lnk].filter(Boolean)))
    if (!knownExes.has(p) && !pinned.has(p) && !knownApps.has(p)) return null
    return resolveIcon(p)
  })
  // Pinned (non-built-in) apps: launch only entries that are in the saved pinned list.
  ipcMain.on('pin:launch', (_e, id) => {
    const e = (settings.pins || []).find((p) => p && p.id === id && !p.builtin)
    const target = e && (e.lnk || e.exe)
    if (typeof target === 'string' && target.startsWith(STORE_PREFIX)) openStoreApp(target) // pinned Store app
    else if (typeof target === 'string' && fs.existsSync(target)) shell.openPath(target)
  })
  // Resolve a Start Menu shortcut to the program it launches (so running windows can be matched to the pin).
  ipcMain.handle('apps:resolve', (_e, lnk) => {
    if (!knownApps.has(lnk) || lnk.startsWith(STORE_PREFIX)) return null
    try { return { target: shell.readShortcutLink(lnk).target || null } } catch { return null }
  })
  ipcMain.handle('apps:icon', async (_e, p) => {
    if (!knownApps.has(p)) return null
    return resolveIcon(p)
  })
  ipcMain.on('apps:open', (_e, p) => {
    if (!knownApps.has(p)) return
    if (p.startsWith(STORE_PREFIX)) openStoreApp(p)
    else shell.openPath(p)
  })
  ipcMain.on('web-search', (_e, q) => {
    if (typeof q === 'string' && q.trim()) shell.openExternal('https://www.bing.com/search?q=' + encodeURIComponent(q.trim().slice(0, 300)))
  })
  ipcMain.on('power', (_e, action) => {
    const cmds = {
      lock: ['rundll32.exe', ['user32.dll,LockWorkStation']],
      sleep: ['rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']],
      restart: ['shutdown.exe', ['/r', '/t', '0']],
      shutdown: ['shutdown.exe', ['/s', '/t', '0']],
    }
    const c = cmds[action]
    if (c) spawn(c[0], c[1], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
  })
  // ----- system tray: volume, network, shell flyouts -----
  // Volume, microphone and the per-app mixer go through one helper process (audio.cjs) that stays up while PrismTB runs:
  // the microphone button has to follow changes made elsewhere (a headset button, Windows' privacy switch).
  const audio = createAudio({ exe: helperExe('audio-host.exe'), script: unpacked(path.join(__dirname, 'audio-host.ps1')) })
  app.on('before-quit', () => audio.stop())
  ipcMain.handle('battery:present', () => new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', '(Get-CimInstance Win32_Battery | Measure-Object).Count'],
      { windowsHide: true, timeout: 8000 }, (err, out) => resolve(!err && Number(out.trim()) > 0))
  }))
  ipcMain.handle('audio:get', () => audio.get())
  ipcMain.handle('audio:set', (_e, v) => audio.setVolume(v))
  ipcMain.handle('audio:mute', (_e, m) => audio.setMute(!!m))
  ipcMain.handle('audio:micmute', async (_e, m) => { const r = await audio.setMicMute(!!m); if (r) push('audio', r); return r })
  ipcMain.handle('audio:apps', () => audio.apps())
  ipcMain.handle('audio:appvol', (_e, name, v) => (typeof name === 'string' ? audio.setAppVolume(name, v) : null))
  ipcMain.handle('audio:appmute', (_e, name, m) => (typeof name === 'string' ? audio.setAppMute(name, !!m) : null))
  // The microphone shortcut works from anywhere, including inside a game.
  let micKeyOk = true, micKeyActive = null
  const toggleMic = async () => {
    const cur = await audio.get()
    if (!cur || !cur.micPresent) return
    const next = await audio.setMicMute(!cur.micMuted)
    if (next) push('audio', next)
  }
  const registerMicKey = () => {
    try { if (micKeyActive) globalShortcut.unregister(micKeyActive) } catch { /* gone */ }
    micKeyActive = null
    const accel = comboToAccelerator(settings.micKey)
    micKeyOk = !accel || (() => { try { return globalShortcut.register(accel, toggleMic) } catch { return false } })()
    if (accel && micKeyOk) micKeyActive = accel
    if (accel && !micKeyOk) timeline('microphone shortcut ' + accel + ' is taken by another program')
  }
  // Countdown timers ("timer 5m" in the search box) live here so a rebuilt bar keeps them.
  const timers = createTimers({
    onChange: (list) => push('timers', list),
    onDone: (t) => {
      try { new Notification({ title: 'Timer finished', body: t.label || 'Your timer is up' }).show() } catch { /* no notifications */ }
      try { shell.beep(); setTimeout(() => shell.beep(), 450) } catch { /* no sound */ }
      push('timer-done', t)
    },
  })
  ipcMain.handle('timer:start', (_e, ms, label) => timers.start(ms, label))
  ipcMain.handle('timer:cancel', (_e, id) => timers.cancel(id))
  ipcMain.handle('timer:list', () => timers.list())
  app.on('before-quit', () => timers.stop())
  const rates = createRates({ file: path.join(app.getPath('userData'), 'rates.json') })
  ipcMain.handle('rates:get', () => rates.get())
  // ----- games shelf: what is installed (read from Steam, Riot and Epic's own files), recent play and hours -----
  const gameStore = createGameStore({ file: path.join(app.getPath('userData'), 'games.json') })
  let gamesFound = [], gamesAt = 0, gamesBusy = null
  const steamRoot = () => new Promise((resolve) => {
    execFile('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true, timeout: 4000 }, (err, out) => {
      const m = !err && /SteamPath\s+REG_SZ\s+(.+)/i.exec(out || '')
      const fallback = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((p) => path.join(p, 'Steam')).find((p) => fs.existsSync(p))
      resolve(m ? path.normalize(m[1].trim()) : fallback || null)
    })
  })
  const refreshGames = (force) => {
    if (!force && Date.now() - gamesAt < 60000) return Promise.resolve()
    gamesBusy ??= steamRoot().then((steam) => discoverGames({ steam, programData: process.env.ProgramData || 'C:\\ProgramData' }))
      .then((list) => { gamesFound = list; gamesAt = Date.now() }).catch(() => {}).finally(() => { gamesBusy = null })
    return gamesBusy
  }
  gameTracker = createTracker({ store: gameStore, games: () => gamesFound })
  for (const ev of ['before-quit', 'will-quit']) app.on(ev, () => gameStore.flush())
  let playingNow = null
  notifyPlaying = (ids) => {
    const g = ids && ids.length ? gameTracker.find(ids[0]) : null
    const v = g ? { id: g.id, name: g.name } : null
    if ((v && v.id) === (playingNow && playingNow.id)) return
    playingNow = v; push('game-playing', v)
  }
  ipcMain.handle('game:playing', () => playingNow)
  ipcMain.handle('games:list', async () => { await refreshGames(false); return gameTracker.shelf() })
  ipcMain.handle('games:launch', (_e, id) => {
    const g = typeof id === 'string' ? gameTracker.find(id) : null
    if (!g || !g.launch) return false
    // only the launchers' own links, or a program that is on the shelf: nothing the page sends is ever run
    if (g.launch.type === 'url' && /^(steam:\/\/|com\.epicgames\.launcher:\/\/)/.test(g.launch.url)) { shell.openExternal(g.launch.url).catch(() => {}); return true }
    if (g.launch.type === 'exe' && fs.existsSync(g.launch.exe)) { spawn(g.launch.exe, g.launch.args || [], { detached: true, stdio: 'ignore', cwd: path.dirname(g.launch.exe) }).unref(); return true }
    return false
  })
  ipcMain.handle('games:add', async (e) => {
    const parent = BrowserWindow.fromWebContents(e.sender)
    const r = await dialog.showOpenDialog(parent && !parent.isDestroyed() ? parent : undefined, { title: 'Add a game', properties: ['openFile'], filters: [{ name: 'Programs', extensions: ['exe'] }] })
    const exe = !r.canceled && r.filePaths[0]
    const id = exe ? gameTracker.addManual(exe) : null
    if (id) push('toast', 'Added ' + gameTracker.find(id).name + ' to your games')
    return gameTracker.shelf()
  })
  ipcMain.handle('games:remove', (_e, id) => { if (typeof id === 'string') gameTracker.remove(id); return gameTracker.shelf() })
  const coverCache = new Map()
  ipcMain.handle('games:cover', (_e, id) => {
    if (coverCache.has(id)) return coverCache.get(id)
    const g = typeof id === 'string' ? gameTracker.find(id) : null
    if (!g || !g.cover) return null
    try { const img = nativeImage.createFromPath(g.cover); if (img.isEmpty()) return null; const url = img.resize({ height: 168 }).toDataURL(); coverCache.set(id, url); return url } catch { return null }
  })
  ipcMain.handle('mic:key-status', () => ({ key: comboToAccelerator(settings.micKey), ok: micKeyOk }))
  // ---- scenes ----
  // The scene itself lives in the bar (it always starts on Default). The main process only learns which one is on,
  // so it reads GPU and ping while Gaming and the clipboard while Work, and nothing otherwise.
  let sceneKeyOk = true, sceneKeyActive = null, scene = 'default'
  const registerSceneKey = () => {
    try { if (sceneKeyActive) globalShortcut.unregister(sceneKeyActive) } catch { /* gone */ }
    sceneKeyActive = null
    const accel = comboToAccelerator(settings.sceneKey)
    sceneKeyOk = !accel || (() => { try { return globalShortcut.register(accel, () => push('scene-cycle', true)) } catch { return false } })()
    if (accel && sceneKeyOk) sceneKeyActive = accel
    if (accel && !sceneKeyOk) timeline('scene shortcut ' + accel + ' is taken by another program')
  }
  const clipHistory = scenes.createClipboardHistory()
  let sceneTimers = []
  const stopSceneWork = () => { sceneTimers.forEach(clearInterval); sceneTimers = []; clipHistory.clear() }
  ipcMain.on('scene:set', (_e, id) => {
    if (!['default', 'gaming', 'work'].includes(id) || id === scene) return
    scene = id; stopSceneWork()
    if (id === 'gaming') {
      const go = async () => { const [gpu, ping] = await Promise.all([scenes.readGpu(), scenes.readPing()]); if (scene === 'gaming') push('game-stats', { gpu, ping }) }
      go(); sceneTimers.push(setInterval(go, 4000))
    }
    if (id === 'work') {
      const go = () => { try { if (clipHistory.add(clipboard.readText(), clipboard.availableFormats().includes('ExcludeClipboardContentFromMonitorProcessing'))) push('clip', clipHistory.list()) } catch { /* clipboard busy */ } }
      go(); sceneTimers.push(setInterval(go, 1500))
    }
  })
  ipcMain.handle('clip:list', () => clipHistory.list())
  ipcMain.on('clip:copy', (_e, text) => { if (typeof text === 'string' && clipHistory.list().includes(text)) { try { clipboard.writeText(text) } catch { /* busy */ } } })
  ipcMain.handle('scene:key-status', () => ({ key: comboToAccelerator(settings.sceneKey), ok: sceneKeyOk }))
  app.on('before-quit', stopSceneWork)
  registerMicKeyFn = () => { registerMicKey(); registerSceneKey() }
  ipcMain.handle('net:get', () => new Promise((resolve) => {
    const nets = Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal)
    const connected = nets.length > 0
    execFile('netsh', ['wlan', 'show', 'interfaces'], { windowsHide: true, timeout: 4000 }, (err, out) => {
      const m = !err && /^\s*SSID\s*:\s*(.+)$/m.exec(out || '')
      if (m) return resolve({ type: 'wifi', name: m[1].trim(), connected })
      resolve({ type: connected ? 'ethernet' : 'none', name: connected ? 'Ethernet' : 'Not connected', connected })
    })
  }))
  // Win+A (quick settings) / Win+N (notification center) via synthesized key events.
  // Win+A (quick settings) / Win+N (notification center): pressed directly, no helper process.
  ipcMain.on('shell-key', (_e, which) => {
    // Windows 10 keeps notifications in the Action Center (Win+A); Windows 11 moved them to Win+N.
    const win11 = Number(os.release().split('.')[2]) >= 22000
    const key = { quick: 0x41, notifications: win11 ? 0x4e : 0x41 }[which]
    if (key) pressWinKey(key)
  })
  ipcMain.handle('tray:chevron', () => tray.hasChevron())
  let opening = false
  ipcMain.on('tray:overflow', (e, screenX) => {
    const clicked = BrowserWindow.fromWebContents(e.sender)
    const d = clicked ? screen.getDisplayMatching(clicked.getBounds()) : screen.getPrimaryDisplay()
    const tl = screen.dipToScreenPoint({ x: d.bounds.x, y: d.bounds.y })
    const br = screen.dipToScreenPoint({ x: d.bounds.x + d.bounds.width, y: d.bounds.y + d.bounds.height })
    const area = { left: tl.x, right: br.x, barTop: br.y - Math.round(reserveHeightDip() * d.scaleFactor) }
    // Windows closes its flyout if it can't take focus, so let go of the foreground first.
    clicked?.blur()
    const anchor = typeof screenX === 'number' ? screen.dipToScreenPoint({ x: screenX, y: d.bounds.y }).x : undefined
    // Windows ignores the chevron while the taskbar window is hidden, so bring it back (it stays off-screen
    // under auto-hide) just for the flyout, then hide it again once the flyout closes.
    const hidden = settings.taskbarWindowHidden
    opening = true
    if (hidden && !taskbarHold) { taskbarHold = true; try { taskbar.showGhost('primary') } catch {} }
    const finish = () => {
      taskbarHold = false; opening = false
      try { if (settings.taskbarWindowHidden) taskbar.setHidden('primary', true) } catch {}
    }
    // The tray needs a moment to lay out after being un-hidden, so retry until the flyout is really open.
    const attempt = (n) => {
      tray.showOverflow(anchor, area)
      // Never click again while the first click may still be opening it (a second click closes it): wait up to 700 ms.
      let waited = 0
      const look = setInterval(() => {
        waited += 40
        if (tray.overflowVisible()) { clearInterval(look); watch() }
        else if (waited >= 700) { clearInterval(look); if (n < 3) attempt(n + 1); else watch() }
      }, 40)
    }
    const watch = () => {
      if (!hidden) return
      let seen = tray.overflowVisible(), ticks = 0
      const poll = setInterval(() => {
        ticks++
        const vis = tray.overflowVisible()
        if (vis) seen = true
        // closed after being open, never opened, or gave up after ~10s: put the taskbar back out of sight
        if ((seen && !vis) || (!seen && ticks > 4) || ticks > 40) { clearInterval(poll); finish() }
      }, 250)
    }
    attempt(1) // measured: the flyout opens ~20 ms after the click even with the taskbar just un-hidden, so no waiting
  })
  // Windows' foreground lock refuses a plain focus(), so the Start menu would open without a caret and typed keys were lost.
  const grabFocus = (w) => {
    if (!w || w.isDestroyed()) return
    try { const b = w.getNativeWindowHandle(); focusWindow(Number(b.length >= 8 ? b.readBigUInt64LE(0) : b.readUInt32LE(0))) } catch { /* fall through to the plain call */ }
    w.focus(); w.webContents.focus()
  }
  ipcMain.handle('start-ready', () => { try { return require('./winkey.cjs').endCapture() } catch { return '' } })
  ipcMain.on('take-focus', (e) => grabFocus(BrowserWindow.fromWebContents(e.sender)))

  timeline('ready')
  restoreTaskbar() // repair a previous unclean exit before doing anything else
  selfHeal = createSelfHeal({ app, powerMonitor, globalShortcut, barWindows, appbar, syncBars, schedulePin, restoreTaskbar, logFile: healLog(), onHealth, onStuck })
  syncBars()
  timeline('bars created')
  selfHeal.start()
  applyLogin()
  setInterval(() => applyGameFront(settings.overFullscreen ? null : require('./fullscreen.cjs').fullscreenForeground([process.pid])), 400)
  registerMicKeyFn()
  // The Windows key opens PrismTB's Start menu (on the monitor the mouse is on) instead of Windows' own.
  try {
    require('./winkey.cjs').start(() => {
      const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
      const w = barWindows.get(d.id) || [...barWindows.values()].find((b) => !b.isDestroyed())
      if (w && !w.isDestroyed()) { grabFocus(w); w.webContents.send('open-start') }
    }, () => settings.winStart !== false && !gameInFront && barWindows.size > 0 && selfHeal && selfHeal.isHealthy())
  } catch (e) { timeline('Windows key hook failed: ' + e.message) }
  // Plugging a monitor in or out, or changing resolution, rebuilds the set of bars.
  let displayTimer = null
  const displaysChanged = () => { clearTimeout(displayTimer); displayTimer = setTimeout(() => { syncBars(); schedulePin() }, 300) }
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, displaysChanged)
  app.on('before-quit', () => { appbar.release(); restoreTaskbar() })
  app.on('will-quit', () => { try { require('./winkey.cjs').stop() } catch {} appbar.release(); restoreTaskbar() })
  process.on('exit', () => { appbar.release(); restoreTaskbar() })
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { appbar.release(); restoreTaskbar(); app.exit(0) })

  const push = (ch, v) => barWindows.forEach((w) => { if (!w.isDestroyed()) w.webContents.send(ch, v) })
  setInterval(() => push('stats', sampleStats()), 2000)
  // Each poll spawns a helper process, so skip a tick if the last one is still running.
  const every = (ms, fn) => { let busy = false; setInterval(async () => { if (busy) return; busy = true; try { await fn() } finally { busy = false } }, ms) }
  every(2000, async () => push('windows', await sampleWindows()))
  // Not needed for the first paint: start once the bar has drawn (or after 20 s at the latest), so login stays quick.
  let extrasStarted = false
  startExtras = () => {
    if (extrasStarted) return
    extrasStarted = true
    loadStoreApps() // warm the Store-app list (and its logos) in the background
    refreshGames(true) // so the first time the Start menu opens, the games are already there
    every(5000, async () => { const a = await audio.get(); if (a) push('audio', a) }) // keeps the microphone button true
    every(15000, async () => push('nowplaying', await sampleNowPlaying())) // each check starts PowerShell, so keep it infrequent
  }
  setTimeout(startExtras, 20000)
  // The heartbeat the failsafe helper watches: written only while the bars are healthy.
  setInterval(() => { if (barsOk) fs.writeFile(heartbeatFile(), String(Date.now()), () => {}) }, 2000)
})

let registerMicKeyFn = () => {}
let startExtras = () => {}
let firstHealthy = true
// Healthy bars: hide the Windows taskbar (if that's the setting). Not healthy: show it, so there's always a taskbar.
function onHealth(ok, why) {
  barsOk = ok
  if (ok) {
    try { fs.writeFileSync(heartbeatFile(), String(Date.now())) } catch { /* the next beat writes it */ }
    if (firstHealthy) { firstHealthy = false; timeline('bar drawn') }
    applyTaskbar()
    if (settings.hideTaskbar) timeline('Windows taskbar hidden')
    startExtras()
  } else {
    timeline('bar not healthy (' + why + '): Windows taskbar shown')
    if (settings.hideTaskbar) {
      clearInterval(taskbarWatch); taskbarWatch = null
      try { taskbar.setWindowsHidden(false) } catch { /* best effort */ }
      try { if (settings.taskbarRestoreTo === false) taskbar.setAutoHide(false) } catch { /* best effort */ }
    }
  }
}
// Two rebuilds didn't get the bar drawing: relaunch once without the GPU.
function onStuck(why) {
  if (SOFTWARE) { timeline('still not drawing in software mode (' + why + '): keeping the Windows taskbar'); return }
  timeline('relaunching in software drawing mode (' + why + ')')
  app.relaunch({ args: [...process.argv.slice(1), '--prismtb-software'] })
  app.quit()
}

let lastTaskView = 0
// Whitelisted launch commands, keyed by pinned app id.
const LAUNCHERS = {
  explorer: ['explorer.exe'],
  browser: ['microsoft-edge:'],
  code: ['code'],
  design: ['figma:'],
  terminal: ['wt.exe'],
  music: ['spotify:'],
  settings: ['ms-settings:'],
  start: ['explorer.exe', 'shell:AppsFolder'],
  search: ['search-ms:'],
  taskview: ['explorer.exe', 'shell:::{3080F90E-D7AD-11D9-BD98-0000947B0257}'],
  widgets: ['ms-widgets:'],
}

app.on('window-all-closed', () => { /* stay running: a rebuild closes every bar for a moment */ })
