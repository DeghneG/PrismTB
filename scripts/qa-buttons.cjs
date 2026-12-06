// Button QA: clicks every control against a stubbed backend and checks the result.
// Usage: electron scripts/qa-buttons.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1440, height: 810, show: true, x: 0, y: 0,
    webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qa-' + Date.now() },
  })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  win.webContents.on('render-process-gone', () => errors.push('renderer crashed'))
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c).catch((e) => { console.log('JS FAILED:', c.trim().slice(0, 120), '->', e.message); throw e })
  await wait(2500)

  // helpers evaluated in the page
  await js(`
    window.$ = (s) => document.querySelector(s)
    window.byLabel = (l) => document.querySelector('[aria-label="' + l + '"]')
    window.click = (el) => { if (!el) throw new Error('missing element'); el.click() }
    window.setInput = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
    window.esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    window.calls = () => JSON.parse(window.__qa.calls())
    undefined
  `)
  // give the dock real running windows
  await js(`__qa.emit('windows', { windows: [
    { id: 11, title: 'Docs', name: 'File Explorer', exe: 'C:\\\\Windows\\\\explorer.exe' },
    { id: 12, title: 'Tab', name: 'Chrome', exe: 'C:\\\\chrome.exe' },
    { id: 13, title: 'App.jsx', name: 'Code', exe: 'C:\\\\Code.exe' },
    { id: 14, title: 'Chat', name: 'Claude', exe: 'C:\\\\claude.exe' } ], activeId: 13 })`)
  await js(`__qa.emit('nowplaying', { title: 'Song', artist: 'Band', status: 'Playing' })`)
  await js(`__qa.emit('stats', { cpu: 42, ram: 61 })`)
  await wait(500)

  const test = async (name, fn) => {
    try { await js(`__qa.clear()`); const out = await fn(); results.push([name, out === false ? 'FAIL' : 'PASS']) }
    catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) }
    await js(`esc()`); await wait(150)
  }
  const has = async (...needle) => js(`calls().some(c => ${JSON.stringify(needle)}.every((n, i) => JSON.stringify(c[i]) === JSON.stringify(n)))`)
  const panelOpen = (sel) => js(`!!document.querySelector('${sel}:not([data-leaving])')`)

  // ---- live data renders ----
  await test('left island shows CPU 42% / RAM 61%', async () => js(`document.body.innerText.includes('CPU 42%') && document.body.innerText.includes('RAM 61%')`))
  await test('now playing shows track', async () => js(`document.body.innerText.includes('Song')`))
  await test('dock: open pill count = 4 running apps', async () => (await js(`document.querySelectorAll('.slot.open').length`)) === 4)
  await test('dock: active pill on Code Editor only', async () => (await js(`[...document.querySelectorAll('.slot.active')].length`)) === 1)

  // ---- dock: system buttons ----
  await test('Start opens Start menu', async () => { await js(`click(byLabel('Start'))`); await wait(500); return panelOpen('.launcher.start') })
  await test('Start toggles closed on 2nd click', async () => { await js(`click(byLabel('Start'))`); await wait(400); await js(`click(byLabel('Start'))`); await wait(400); return !(await panelOpen('.launcher')) })
  await test('Search opens Search panel', async () => { await js(`click(byLabel('Search'))`); await wait(500); return panelOpen('.launcher.search') })
  await test('Task View launches taskview', async () => { await js(`click(byLabel('Task View'))`); return has('launch', 'taskview') })
  await test('Widgets opens settings panel', async () => { await js(`click(byLabel('Widgets'))`); await wait(500); return panelOpen('.settings') })

  // ---- dock: apps ----
  await test('running app click focuses window (Explorer)', async () => { await js(`click(byLabel('File Explorer'))`); return has('focus', 11) })
  await test('running app click focuses window (Browser)', async () => { await js(`click(byLabel('Browser'))`); return has('focus', 12) })
  await test('not-running app click launches (Terminal)', async () => { await js(`click(byLabel('Terminal'))`); return has('launch', 'terminal') })
  await test('not-running app click launches (Music)', async () => { await js(`click(byLabel('Music'))`); return has('launch', 'music') })
  await test('not-running app click launches (Settings)', async () => { await js(`click(byLabel('Settings'))`); return has('launch', 'settings') })
  await test('unpinned running app shows its real icon, not a letter', async () => { await wait(300); return (await js(`!!document.querySelector('.tb-btn.extra img.app-icon') && !document.querySelector('.tb-btn.extra .letter')`)) })
  await test('unpinned running app (Claude) focuses', async () => { await js(`click(byLabel('Claude'))`); return has('focus', 14) })

  // ---- left island ----
  await test('weather chip opens settings', async () => { await js(`click(byLabel('Weather'))`); await wait(500); return panelOpen('.settings') })

  // ---- right island ----
  await test('settings button opens settings', async () => { await js(`click(byLabel('Prism settings'))`); await wait(500); return panelOpen('.settings') })
  await test('tray opens quick settings', async () => { await js(`click(byLabel('Network, volume and battery'))`); await wait(500); return panelOpen('.quick') })
  await test('clock opens calendar', async () => { await js(`click(byLabel('Date and time'))`); await wait(500); return panelOpen('.calendar') })
  await test('^ button is present and opens hidden icons', async () => { await js(`click(byLabel('Show hidden icons'))`); return js(`calls().some(c => c[0] === 'showHiddenIcons')`) })
  await test('^ sits left of the network/volume group', async () => js(`(() => { const a = byLabel('Show hidden icons').getBoundingClientRect(), b = byLabel('Network, volume and battery').getBoundingClientRect(); return a.right <= b.left })()`))
  await test('bell sends notifications key', async () => { await js(`click(byLabel('Notifications'))`); return has('shellKey', 'notifications') })

  // ---- quick settings ----
  await test('quick: mute button mutes', async () => { await js(`click(byLabel('Network, volume and battery'))`); await wait(500); await js(`click(byLabel('Mute'))`); return has('setMute', true) })
  await test('quick: slider sets volume', async () => {
    await js(`click(byLabel('Network, volume and battery'))`); await wait(500)
    await js(`(() => { const i = byLabel('Volume'); setInput(i, '73'); i.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })) })()`)
    await wait(200); return has('setVolume', 73)
  })
  await test('quick: "Open Windows quick settings" sends key', async () => { await js(`click(byLabel('Network, volume and battery'))`); await wait(500); await js(`click([...document.querySelectorAll('.quick button')].find(b => b.textContent.includes('quick settings')))`); return has('shellKey', 'quick') })
  await test('quick: Settings button launches settings', async () => { await js(`click(byLabel('Network, volume and battery'))`); await wait(500); await js(`click([...document.querySelectorAll('.quick button')].find(b => b.textContent.trim() === 'Settings'))`); return has('launch', 'settings') })

  // ---- microphone ----
  await test('mic: button is on the right island when a microphone exists', async () => js(`!!byLabel('Mute microphone')`))
  await test('mic: click mutes the microphone', async () => { await js(`click(byLabel('Mute microphone'))`); await wait(200); return has('setMicMute', true) })
  await test('mic: while muted the button says so and turns red', async () => {
    await js(`__qa.emit('audio', { micMuted: true })`); await wait(150)
    const ok = await js(`!!byLabel('Unmute microphone') && byLabel('Unmute microphone').classList.contains('muted') && getComputedStyle(byLabel('Unmute microphone')).color === 'rgb(255, 107, 107)'`)
    await js(`__qa.emit('audio', { micMuted: false })`); await wait(100)
    return ok
  })
  await test('mic: the button follows a change made elsewhere (shortcut, headset)', async () => {
    await js(`__qa.emit('audio', { micMuted: true })`); await wait(120)
    const on = await js(`byLabel('Unmute microphone') && byLabel('Unmute microphone').getAttribute('aria-pressed')`)
    await js(`__qa.emit('audio', { micMuted: false })`); await wait(120)
    return on === 'true' && (await js(`byLabel('Mute microphone').getAttribute('aria-pressed')`)) === 'false'
  })
  await test('mic: no microphone, no button', async () => {
    await js(`__qa.emit('audio', { micPresent: false })`); await wait(120)
    const gone = await js(`!byLabel('Mute microphone') && !byLabel('Unmute microphone')`)
    await js(`__qa.emit('audio', { micPresent: true })`); await wait(120)
    return gone && (await js(`!!byLabel('Mute microphone')`))
  })
  await test('mic: the tooltip names the shortcut', async () => (await js(`byLabel('Mute microphone').title`)).includes('Ctrl+Alt+M'))

  // ---- volume mixer ----
  await test('mixer: the volume panel lists each app with its own slider', async () => {
    await js(`click(byLabel('Network, volume and battery'))`); await wait(600)
    return (await js(`document.querySelectorAll('.mx-row').length`)) === 2 && (await js(`!!byLabel('Spotify volume') && !!byLabel('Riot Client volume')`))
  })
  await test('mixer: dragging an app slider sets that app only', async () => {
    await js(`click(byLabel('Network, volume and battery'))`); await wait(600)
    await js(`(() => { const i = byLabel('Spotify volume'); setInput(i, '33'); i.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })) })()`)
    await wait(200); return (await has('setAppVolume', 'Spotify', 33)) && !(await has('setVolume'))
  })
  await test('mixer: an app mute button mutes that app (names with spaces work)', async () => {
    await js(`click(byLabel('Network, volume and battery'))`); await wait(600)
    await js(`click(byLabel('Unmute Riot Client'))`); await wait(150)
    return has('setAppMute', 'Riot Client', false)
  })
  await test('mixer: muted app is shown muted, sound-making app is highlighted', async () => {
    await js(`click(byLabel('Network, volume and battery'))`); await wait(600)
    return (await js(`byLabel('Unmute Riot Client').getAttribute('aria-pressed')`)) === 'true' && (await js(`document.querySelectorAll('.mx-row.live').length`)) === 1
  })
  await test('mixer: the main volume slider and mute still work beside it', async () => {
    await js(`click(byLabel('Network, volume and battery'))`); await wait(600)
    await js(`click(byLabel('Mute'))`); return has('setMute', true)
  })
  await test('settings: the microphone shortcut field saves a new combo', async () => {
    await js(`click(byLabel('Prism settings'))`); await wait(450)
    await js(`byLabel('Microphone mute shortcut').click()`)
    await js(`byLabel('Microphone mute shortcut').dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', key: 'k', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))`); await wait(150)
    return has('setSettings', { micKey: { ctrl: true, shift: true, alt: false, code: 'KeyK' } })
  })

  // ---- calendar ----
  await test('calendar: next/previous month changes label', async () => {
    await js(`click(byLabel('Date and time'))`); await wait(500)
    const a = await js(`$('.chead b').textContent`)
    await js(`click(byLabel('Next month'))`); const b = await js(`$('.chead b').textContent`)
    await js(`click(byLabel('Previous month'))`); const c = await js(`$('.chead b').textContent`)
    return a !== b && a === c
  })

  // ---- settings panel ----
  const openSettings = async () => { await js(`click(byLabel('Prism settings'))`); await wait(450) }
  await test('settings: theme light', async () => { await openSettings(); await js(`click([...document.querySelectorAll('.settings .seg button')].find(b => b.textContent.toLowerCase() === 'light'))`); await wait(150); return (await js(`document.documentElement.dataset.theme`)) === 'light' })
  await test('settings: theme dark', async () => { await openSettings(); await js(`click([...document.querySelectorAll('.settings .seg button')].find(b => b.textContent.toLowerCase() === 'dark'))`); await wait(150); return (await js(`document.documentElement.dataset.theme`)) === 'dark' })
  await test('settings: accent swatch changes --accent', async () => { await openSettings(); await js(`click(byLabel('Accent #ff8fb1'))`); await wait(150); return (await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)) === '#ff8fb1' })
  await test('settings: reserve space Off saved', async () => { await openSettings(); await js(`click([...document.querySelectorAll('.settings .row')].find(r => r.textContent.includes('Reserve')).querySelectorAll('button')[1])`); return has('setSettings', { reserveSpace: false }) })
  await test('settings: hide taskbar On saved', async () => { await openSettings(); await js(`click([...document.querySelectorAll('.settings .row')].find(r => r.textContent.includes('Hide Windows')).querySelectorAll('button')[0])`); return has('setSettings', { hideTaskbar: true }) })
  await test('settings: city Set saves + fetches weather', async () => {
    await openSettings(); await js(`setInput($('.settings input[type=text]'), 'Manila')`)
    await js(`$('.settings form').requestSubmit()`); await wait(500)
    return (await has('setSettings', { city: 'Manila', cityLat: null, cityLon: null })) && (await js(`calls().some(c => c[0] === 'getWeather' && c[1].name === 'Manila')`)) && (await js(`document.body.innerText.includes('28°C')`))
  })
  const seg = (label, text) => `click([...document.querySelectorAll('.settings .row')].find(r => r.firstElementChild.textContent === '${label}').querySelector('.seg') ? [...[...document.querySelectorAll('.settings .row')].find(r => r.firstElementChild.textContent === '${label}').querySelectorAll('.seg button')].find(b => b.textContent === '${text}') : null)`
  const val = (expr) => js(expr)
  await test('settings: style Bar shows translucent strip', async () => { await openSettings(); await js(seg('Style', 'Bar')); await wait(150); return (await val(`document.documentElement.dataset.style`)) === 'bar' && (await val(`getComputedStyle(document.querySelector('.strip')).display`)) === 'block' })
  await test('settings: style Clear removes island glass', async () => { await openSettings(); await js(seg('Style', 'Clear')); await wait(150); return (await val(`getComputedStyle(document.querySelector('.dock')).backgroundImage`)) === 'none' })
  await test('settings: style Islands restores glass', async () => { await openSettings(); await js(seg('Style', 'Islands')); await wait(150); return (await val(`getComputedStyle(document.querySelector('.dock')).backgroundImage.includes('gradient')`)) })
  await test('settings: opacity slider changes glass alpha', async () => {
    await openSettings(); const before = await val(`getComputedStyle(document.documentElement).getPropertyValue('--glass')`)
    await js(`setInput(byLabel('Glass opacity'), '30')`); await wait(150)
    const after = await val(`getComputedStyle(document.documentElement).getPropertyValue('--glass')`)
    return before !== after && (await has('setSettings', { opacity: 30 }))
  })
  await test('settings: blur slider changes --blur', async () => { await openSettings(); await js(`setInput(byLabel('Glass blur'), '12')`); await wait(150); return (await val(`getComputedStyle(document.documentElement).getPropertyValue('--blur').trim()`)) === '12px' })
  await test('settings: size Large zooms UI', async () => { await openSettings(); await js(seg('Size', 'Large')); await wait(150); const z = await val(`document.documentElement.style.zoom`); await js(`click(byLabel('Close'))`); await openSettings(); await js(seg('Size', 'Normal')); return z === '1.15' })
  await test('settings: Weather Off hides weather chip', async () => { await openSettings(); await js(seg('Weather', 'Off')); await wait(150); const gone = await val(`!byLabel('Weather')`); await js(seg('Weather', 'On')); return gone })
  await test('settings: CPU/RAM Off hides monitor', async () => { await openSettings(); await js(seg('CPU / RAM', 'Off')); await wait(150); const gone = await val(`!byLabel('System monitor')`); await js(seg('CPU / RAM', 'On')); return gone })
  await test('settings: Now playing Off hides player', async () => { await openSettings(); await js(seg('Now playing', 'Off')); await wait(150); const gone = await val(`!byLabel('Now playing')`); await js(seg('Now playing', 'On')); return gone })
  await test('settings: Start with Windows On saved', async () => { await openSettings(); await js(seg('Start with Windows', 'On')); return has('setSettings', { startAtLogin: true }) })
  const cityIn = `$('.settings input[type=text]')`
  const typeCity = (v) => js(`setInput(${cityIn}, '${v}')`)
  await test('city: typing shows suggestion list', async () => { await openSettings(); await typeCity('Man'); await wait(800); return (await js(`document.querySelectorAll('.suggest li').length`)) === 3 && (await has('searchCities', 'Man')) })
  await test('city: arrow keys move highlight', async () => { await openSettings(); await typeCity('Man'); await wait(800); await js(`${cityIn}.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))`); await wait(100); return (await js(`[...document.querySelectorAll('.suggest li')].findIndex(l => l.classList.contains('sel'))`)) === 0 })
  await test('city: clicking a suggestion saves exact place + weather', async () => {
    await openSettings(); await typeCity('Man'); await wait(800)
    await js(`document.querySelector('.suggest li').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`); await wait(500)
    return (await has('setSettings', { city: 'Manila, Metro Manila, Philippines', cityLat: 14.6, cityLon: 121 })) && (await js(`calls().some(c => c[0] === 'getWeather' && c[1].lat === 14.6)`)) && !(await js(`!!$('.suggest')`))
  })
  await test('city: Escape closes list first, panel stays', async () => { await openSettings(); await typeCity('Man'); await wait(800); await js(`${cityIn}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await wait(200); return !(await js(`!!$('.suggest')`)) && (await js(`!!$('.settings')`)) })
  await test('city: one-letter input does not search', async () => { await js(`__qa.clear()`); await openSettings(); await typeCity('M'); await wait(700); return !(await has('searchCities')) })
  await test('settings: Reduce motion On stops transitions, animations and panel fades', async () => {
    await openSettings(); await js(seg('Reduce motion', 'On')); await wait(200)
    const flag = await val(`document.documentElement.dataset.reduceMotion`)
    const trans = await val(`getComputedStyle(document.querySelector('.tb-btn')).transitionDuration`)
    const eq = await val(`getComputedStyle(document.querySelector('.eq i')).animationName`)
    await js(`click(byLabel('Close'))`); await wait(150)
    await js(`click(byLabel('Date and time'))`); await wait(60) // a panel opening now should already be fully visible
    const opacity = await val(`getComputedStyle(document.querySelector('.calendar')).opacity`)
    return flag === 'true' && trans === '0s' && eq === 'none' && opacity === '1' && (await has('setSettings', { reduceMotion: true }))
  })
  await test('settings: Reduce motion Off restores motion', async () => {
    await openSettings(); await js(seg('Reduce motion', 'Off')); await wait(200)
    const flag = await val(`document.documentElement.dataset.reduceMotion`)
    const trans = await val(`getComputedStyle(document.querySelector('.tb-btn')).transitionDuration`)
    return flag === 'false' && trans !== '0s' && (await has('setSettings', { reduceMotion: false }))
  })
  await test('settings: Show bar on Main only / All monitors saved', async () => { await openSettings(); await js(seg('Show bar on', 'Main only')); const a = await has('setSettings', { bars: 'primary' }); await js(seg('Show bar on', 'All monitors')); return a && (await has('setSettings', { bars: 'all' })) })
  await test('settings: there is no Retro theme any more', async () => { await openSettings(); return !(await js(`[...document.querySelectorAll('.settings .seg button')].some(b => b.textContent.toLowerCase() === 'retro')`)) })
  await test('settings: Close button closes panel', async () => { await openSettings(); await js(`click(byLabel('Close'))`); await wait(450); return !(await panelOpen('.settings')) })
  await test('settings: Turn off PrismTB calls quit', async () => { await openSettings(); await js(`click([...document.querySelectorAll('.settings button')].find(b => b.textContent.includes('Turn off')))`); return has('quit') })

  // ---- Start menu ----
  const openStart = async () => { await js(`click(byLabel('Start'))`); await wait(550) }
  await test('start: lists installed apps', async () => { await openStart(); return (await js(`document.querySelectorAll('.aitem').length`)) === 8 })
  await test('start: pinned app opens it', async () => { await openStart(); await js(`click($('.pitem'))`); return has('openApp') })
  await test('start: all-apps item opens it', async () => { await openStart(); await js(`click($('.aitem'))`); return has('openApp') })
  await test('start: Lock acts immediately', async () => { await openStart(); await js(`click([...document.querySelectorAll('.power button')].find(b => b.textContent === 'lock'))`); return has('power', 'lock') })
  await test('start: Restart needs 2 clicks', async () => {
    await openStart(); const b = () => [...document.querySelectorAll('.power button')].find(x => x.textContent.toLowerCase().includes('restart'))
    await js(`(${b.toString()})().click()`); const early = await has('power', 'restart')
    await js(`(${b.toString()})().click()`); const late = await has('power', 'restart')
    return !early && late
  })
  await test('start: typing shows results; Enter opens first app', async () => { await openStart(); await js(`setInput($('.launcher input'), 'calc')`); await wait(200); const shown = await js(`$('.results li').textContent.includes('Calculator')`); await js(`$('.launcher input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`); return shown && (await has('openApp', 'C:/fake/Calculator.lnk')) })
  await test('start: window blur closes panel', async () => { await openStart(); await js(`__qa.emit('blur')`); await wait(250); return !(await panelOpen('.launcher')) })

  // ---- Search ----
  const openSearch = async () => { await js(`click(byLabel('Search'))`); await wait(550) }
  const typeQ = async (v) => { await js(`setInput($('.launcher input'), ${JSON.stringify(v)})`); await wait(250) }
  const enterKey = () => js(`$('.launcher input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`)
  const firstRow = () => js(`$('.results li').textContent`)
  await test('search: "timer 5m" offers a 5 minute timer, and Enter starts it and closes the box', async () => {
    await openSearch(); await typeQ('timer 5m')
    const shown = (await firstRow()).includes('Timer: 5 min') && (await firstRow()).includes('Enter starts')
    await enterKey(); await wait(200)
    return shown && (await has('startTimer', 300000, '')) && !(await panelOpen('.launcher'))
  })
  await test('search: "timer 10m pasta" keeps the name; "set a timer for 1h30m" works', async () => {
    await openSearch(); await typeQ('timer 10m pasta'); const a = (await firstRow()).includes('pasta'); await enterKey(); await wait(200)
    await openSearch(); await typeQ('set a timer for 1h30m'); const b = (await firstRow()).includes('1 h 30 min'); await enterKey(); await wait(200)
    return a && b && (await has('startTimer', 600000, 'pasta')) && (await has('startTimer', 5400000, ''))
  })
  await test('search: a plain word that merely contains "timer" starts nothing', async () => { await openSearch(); await typeQ('timer app'); const t = (await firstRow()).includes('Timer:'); return !t })
  await test('search: "10 km in miles" shows the answer and Enter copies it (box stays open)', async () => {
    await openSearch(); await typeQ('10 km in miles')
    const row = await firstRow()
    await enterKey(); await wait(150)
    return row.includes('10 km = 6.21371 mi') && row.includes('Enter copies') && (await panelOpen('.launcher'))
  })
  await test('search: temperature "100 c to f" and "72°F in °C"', async () => {
    await openSearch(); await typeQ('100 c to f'); const a = (await firstRow()).includes('100 °C = 212 °F')
    await typeQ('72°F in °C'); const b = (await firstRow()).includes('72 °F = 22.2222 °C')
    return a && b
  })
  await test('search: "5 usd to eur" asks for rates once and shows the answer', async () => {
    await openSearch(); await typeQ('5 usd to eur'); await wait(300)
    const row = await firstRow()
    await typeQ('100 php to usd'); await wait(200)
    const row2 = await firstRow()
    const asked = await js(`calls().filter(c => c[0] === 'getRates').length`)
    return row.includes('5.00 USD = 2.50 EUR') && row2.includes('100.00 PHP = 2.00 USD') && asked === 1
  })
  await test('search: no exchange rates (offline) says so instead of guessing', async () => {
    await js(`__qa.setRates(null)`)
    await openSearch(); await typeQ('5 usd to eur'); await wait(300)
    const row = await firstRow()
    await js(`__qa.setRates({ rates: { USD: 1, EUR: 0.5, PHP: 50 }, date: 'd', stale: false })`)
    return row.includes("Can't reach the exchange rates")
  })
  await test('search: sums still work beside the new commands', async () => { await openSearch(); await typeQ('12*(3+4)'); return (await firstRow()).includes('= 84') })
  await test('search: unknown text still offers the web search', async () => { await openSearch(); await typeQ('zzzqq'); return (await js(`$('.results').textContent.includes('Search the web')`)) })
  await test('search: the hint lists the new commands', async () => { await openSearch(); const t = await js(`$('.launcher .hint').textContent`); return t.includes('timer 5m') && t.includes('10 km in miles') && t.includes('5 usd to eur') })

  // ---- timers on the bar ----
  await test('timer chip: no timer, no chip', async () => js(`!document.querySelector('.chip.timer')`))
  await test('timer chip: shows the time left; hover offers Cancel; click cancels that timer', async () => {
    await js(`__qa.emit('timers', [{ id: 7, label: '', ms: 300000, endsAt: Date.now() + 272000 }])`); await wait(250)
    const txt = await js(`document.querySelector('.chip.timer b').textContent`)
    const label = await js(`document.querySelector('.chip.timer').getAttribute('aria-label')`)
    await js(`document.querySelector('.chip.timer').click()`); await wait(150)
    return /^4:3\d$|^4:2\d$/.test(txt) && label.startsWith('Cancel timer') && (await has('cancelTimer', 7))
  })
  await test('timer chip: several timers show the soonest and a count', async () => {
    await js(`__qa.emit('timers', [{ id: 1, label: '', ms: 1, endsAt: Date.now() + 61000 }, { id: 2, label: '', ms: 1, endsAt: Date.now() + 600000 }, { id: 3, label: '', ms: 1, endsAt: Date.now() + 900000 }])`); await wait(250)
    const txt = await js(`document.querySelector('.chip.timer').textContent`)
    return txt.includes('1:0') && txt.includes('+2')
  })
  await test('timer chip: the time counts down on its own', async () => {
    await js(`__qa.emit('timers', [{ id: 4, label: '', ms: 1, endsAt: Date.now() + 61000 }])`); await wait(250)
    const a = await js(`document.querySelector('.chip.timer b').textContent`); await wait(2200)
    const b = await js(`document.querySelector('.chip.timer b').textContent`)
    return a !== b
  })
  await test('timer chip: when a timer finishes the chip says so, and a click dismisses it', async () => {
    await js(`__qa.emit('timers', [])`); await js(`__qa.emit('timer-done', { id: 4, label: 'pasta', ms: 1 })`); await wait(250)
    const done = await js(`document.querySelector('.chip.timer.done') && document.querySelector('.chip.timer.done').textContent`)
    await js(`document.querySelector('.chip.timer.done').click()`); await wait(150)
    return done && done.includes('pasta') && (await js(`!document.querySelector('.chip.timer')`))
  })

  await test('search: math result shown', async () => { await openSearch(); await js(`setInput($('.launcher input'), '12*(3+4)')`); await wait(200); return js(`$('.results').textContent.includes('= 84')`) })
  await test('search: Enter on web result searches the web', async () => { await openSearch(); await js(`setInput($('.launcher input'), 'zzzqq')`); await wait(200); await js(`$('.launcher input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`); return has('webSearch', 'zzzqq') })
  await test('search: arrow keys move selection', async () => { await openSearch(); await js(`setInput($('.launcher input'), 'c')`); await wait(500); await js(`$('.launcher input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))`); await wait(300); return (await js(`[...document.querySelectorAll('.results li')].findIndex(l => l.classList.contains('sel'))`)) === 1 })
  await test('search: clicking an app result opens it', async () => { await openSearch(); await js(`setInput($('.launcher input'), 'notepad')`); await wait(200); await js(`click($('.results li'))`); return has('openApp', 'C:/fake/Notepad.lnk') })
  await test('search: icons follow the app when results change (no stale icon)', async () => {
    await openSearch()
    const firstIcon = () => js(`decodeURIComponent((document.querySelector('.results li img.ico') || {}).src || '')`)
    await js(`setInput($('.launcher input'), 'note')`); await wait(400)
    const a = await firstIcon()
    await js(`setInput($('.launcher input'), 'cal')`); await wait(400)
    const b = await firstIcon()
    await js(`setInput($('.launcher input'), 'excel')`); await wait(400)
    const c = await firstIcon()
    return a.includes('Notepad') && b.includes('Calculator') && c.includes('Excel')
  })
  await test('Escape closes any panel', async () => { await openSearch(); await js(`esc()`); await wait(450); return !(await panelOpen('.launcher')) })

  // ---- dock: pin / unpin / reorder ----
  const rclick = (label) => js(`byLabel('${label}').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))`)
  const menuBtn = (text) => js(`click([...document.querySelectorAll('.ctx button')].find(b => b.textContent === '${text}'))`)
  const pinnedLabels = () => js(`[...document.querySelectorAll('[data-group=pinned] .tb-btn')].map(b => b.getAttribute('aria-label'))`)
  const extraLabels = () => js(`[...document.querySelectorAll('[data-group=extras] .tb-btn')].map(b => b.getAttribute('aria-label'))`)
  const lastPins = () => js(`(() => { const c = calls().filter(x => x[0] === 'setSettings' && 'pins' in x[1]); return c.length ? c[c.length - 1][1].pins : 'none' })()`)
  // ---- hover card: click to switch, X to close ----
  const hoverRows = () => js(`document.querySelectorAll('.slot:hover .pv-row, .slot.hov .pv-row').length`)
  await js(`document.querySelector('[aria-label="Browser"]').closest('.slot').classList.add('hov')`)
  await test('hover card: each window has a Switch row and a Close button', async () => (await js(`!!document.querySelector('.slot.hov .pv-main[aria-label="Switch to Tab"]') && !!document.querySelector('.slot.hov .pv-x[aria-label="Close Tab"]')`)))
  await test('hover card: clicking a window row brings that window forward', async () => { await js(`document.querySelector('.slot.hov .pv-main').click()`); return has('focus', 12) })
  await test('hover card: the X asks that window to close (and does not switch to it)', async () => { await js(`document.querySelector('.slot.hov .pv-x').click()`); return (await has('closeWindow', 12)) && !(await has('focus', 12)) })
  await test('hover card: a bridge covers the gap so the pointer can reach the card', async () => js(`(() => { const cs = getComputedStyle(document.querySelector('.slot.hov .preview'), '::after'); return cs.content !== 'none' && parseFloat(cs.height) >= 40 })()`))
  await js(`document.querySelector('.slot.hov').classList.remove('hov')`)

  await test('dock: reset dock restores defaults', async () => { await openSettings(); await js(`click([...document.querySelectorAll('.settings button')].find(b => b.textContent === 'Reset to defaults'))`); await wait(300); return (await has('setSettings', { pins: null })) && (await pinnedLabels()).length === 7 })
  await test('dock: right-click an unpinned app offers Pin to dock', async () => { await rclick('Claude'); await wait(200); return (await js(`[...document.querySelectorAll('.ctx button')].map(b => b.textContent).join('|')`)) === 'Pin to dock' })
  await test('dock: Pin to dock moves it into the pinned group + toast', async () => {
    await rclick('Claude'); await wait(200); await menuBtn('Pin to dock'); await wait(400)
    const saved = (await lastPins()).some((p) => p.label === 'Claude' && p.exe === 'C:\\claude.exe' && p.id === 'c:c:\\claude.exe')
    return saved && (await pinnedLabels()).includes('Claude') && !(await extraLabels()).includes('Claude') && (await js(`document.querySelector('.toast')?.textContent`)) === 'Pinned Claude'
  })
  await test('dock: pinned custom app (running) focuses its window', async () => { await js(`click(byLabel('Claude'))`); return has('focus', 14) })
  await test('dock: pinned apps offer Unpin + Move left (Claude is last)', async () => { await rclick('Claude'); await wait(200); const t = await js(`[...document.querySelectorAll('.ctx button')].map(b => b.textContent).join('|')`); await js(`esc()`); return t === 'Unpin from dock|Move left' })
  await test('dock: Unpin sends the app back to unpinned running apps', async () => { await rclick('Claude'); await wait(200); await menuBtn('Unpin from dock'); await wait(400); return !(await pinnedLabels()).includes('Claude') && (await extraLabels()).includes('Claude') })
  await test('dock: unpin a built-in app (Music) removes its tile', async () => { await rclick('Music'); await wait(200); await menuBtn('Unpin from dock'); await wait(400); return !(await pinnedLabels()).includes('Music') && (await lastPins()).every((p) => p.id !== 'music') })
  await test('dock: Move right reorders pinned apps', async () => {
    const before = await pinnedLabels()
    await rclick(before[0]); await wait(200); await menuBtn('Move right'); await wait(400)
    const after = await pinnedLabels()
    return after[0] === before[1] && after[1] === before[0]
  })
  await test('dock: Move left reorders pinned apps', async () => {
    const before = await pinnedLabels()
    await rclick(before[1]); await wait(200); await menuBtn('Move left'); await wait(400)
    const after = await pinnedLabels()
    return after[0] === before[1] && after[1] === before[0]
  })
  await test('dock: first pinned app has no Move left; sys buttons have no menu', async () => {
    const first = (await pinnedLabels())[0]
    await rclick(first); await wait(200); const t = await js(`[...document.querySelectorAll('.ctx button')].map(b => b.textContent).join('|')`); await js(`esc()`); await wait(150)
    await rclick('Start'); await wait(200); const none = !(await js(`!!document.querySelector('.ctx')`))
    return !t.includes('Move left') && none
  })
  await test('dock: menu closes on Escape', async () => { await rclick('Browser'); await wait(200); await js(`esc()`); await wait(200); return !(await js(`!!document.querySelector('.ctx')`)) })
  await test('dock: menu closes on outside click', async () => { await rclick('Browser'); await wait(200); await js(`document.querySelector('.strip').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`); await wait(200); return !(await js(`!!document.querySelector('.ctx')`)) })
  await test('start menu: right-click app -> Pin to dock resolves + pins it', async () => {
    await js(`click(byLabel('Start'))`); await wait(550)
    await js(`document.querySelector('.aitem').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 600, clientY: 500 }))`); await wait(250)
    await menuBtn('Pin to dock'); await wait(500)
    const pins = await lastPins()
    return (await has('resolveApp', 'C:/fake/Calculator.lnk')) && pins.some((p) => p.label === 'Calculator' && p.exe === 'C:/fake/Calculator.exe' && p.lnk === 'C:/fake/Calculator.lnk')
  })
  await test('dock: pinned-but-not-running app launches on click', async () => { await js(`esc()`); await wait(200); await js(`click(byLabel('Calculator'))`); return js(`calls().some(c => c[0] === 'launchPin' && c[1] === 'c:c:/fake/calculator.exe')`) })
  await test('dock: pinning an already-pinned app does not duplicate', async () => {
    await js(`click(byLabel('Start'))`); await wait(550)
    await js(`document.querySelector('.aitem').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 600, clientY: 500 }))`); await wait(250)
    await menuBtn('Pin to dock'); await wait(400)
    return (await pinnedLabels()).filter((l) => l === 'Calculator').length === 1 && (await js(`document.querySelector('.toast')?.textContent.includes('already')`))
  })

  await test('hover: only the hovered icon pops (no neighbor lift, no sticky focus pop)', async () => js(`(() => { const rules = [...document.styleSheets].flatMap(s => [...s.cssRules]).map(r => r.cssText).join(' '); return !rules.includes('+ .slot') && !rules.includes('+ .slot:hover') && !rules.includes('focus-within .tb-btn') })()`))

  // ---- scenes: Default / Gaming / Work ----
  const G = [
    { id: 'steam:1', name: 'Hades', source: 'steam', exe: null, seconds: 5400, lastPlayed: 2, sessions: 3, running: false, hasCover: true },
    { id: 'manual:x', name: 'Celeste', source: 'manual', exe: 'C:/g/celeste.exe', seconds: 0, lastPlayed: 0, sessions: 0, running: false, hasCover: false },
    { id: 'riot:valorant', name: 'VALORANT', source: 'riot', exe: null, seconds: 120, lastPlayed: 3, sessions: 1, running: true, hasCover: false },
  ]
  const skin = () => js(`document.documentElement.dataset.skin || 'none'`)
  const sceneLabel = () => js(`document.querySelector('.scene-btn')?.getAttribute('aria-label')`)
  const pickScene = async (name) => { await js(`esc()`); await wait(250); await js(`click(document.querySelector('.scene-btn'))`); await wait(350); await js(`click([...document.querySelectorAll('.scene-opt')].find(b => b.textContent.startsWith('${name}')))`); await wait(500) }
  await test('scenes: the bar starts on Default, with its own skin and the weather chip', async () => (await sceneLabel()) === 'Scene: Default' && (await skin()) === 'none' && (await js(`!!byLabel('Weather') && !byLabel('Games') && !byLabel('Work tools')`)))
  await test('scenes: the scene button lists Default, Gaming and Work', async () => {
    await js(`click(document.querySelector('.scene-btn'))`); await wait(350)
    const t = await js(`[...document.querySelectorAll('.scene-opt')].map(b => b.textContent).join('|')`)
    await js(`esc()`); await wait(200)
    return t.includes('Default') && t.includes('Gaming') && t.includes('Work')
  })
  await test('scenes: Gaming wears the esports look, hides the weather and shows Games + session timer', async () => {
    await js(`__qa.clear()`); await pickScene('Gaming')
    return (await has('setScene', 'gaming')) && (await skin()) === 'esports' && (await sceneLabel()) === 'Scene: Gaming' && (await js(`!byLabel('Weather') && !!byLabel('Games')`))
  })
  await test('scenes: the session timer waits for a game; it starts when one is detected', async () => {
    const idle = await js(`byLabel('No game detected yet')?.textContent`)
    await js(`__qa.emit('game-playing', { id: 'riot:valorant', name: 'VALORANT' })`); await wait(1500)
    const live = await js(`document.querySelector('.chip.session.live')?.getAttribute('aria-label')`)
    await js(`__qa.emit('game-playing', { id: 'riot:valorant', name: 'VALORANT' })`); await wait(200)
    const same = await js(`document.querySelectorAll('.chip.session.live').length`)
    return idle === 'No game yet' && /^Playing VALORANT, session time 0:00:0[0-9]$/.test(live) && same === 1
  })
  await test('scenes: Gaming shows GPU and net latency from the main process, and colours the ping', async () => {
    await js(`__qa.emit('game-stats', { gpu: 63, ping: 25 })`); await wait(250)
    const a = await js(`byLabel('GPU 63')?.textContent + '|' + byLabel('Net 25')?.textContent + '|' + byLabel('Net 25')?.className`)
    await js(`__qa.emit('game-stats', { gpu: null, ping: null })`); await wait(250)
    return a.includes('63%') && a.includes('25 ms') && a.includes('good') && (await js(`byLabel('GPU unknown')?.textContent.includes('--')`))
  })
  await test('scenes: the games shelf only exists in Gaming (button opens it)', async () => {
    await js(`__qa.setGames(${JSON.stringify(G)})`); await js(`click(byLabel('Games'))`); await wait(500)
    const t = await js(`[...document.querySelectorAll('.games-panel .gitem')].map(b => b.textContent).join('|')`)
    return t.includes('Hades') && t.includes('1.5 h played') && t.includes('Playing now') && t.includes('Not played yet')
  })
  await test('scenes: the Start menu no longer carries the games row', async () => {
    await js(`esc()`); await wait(250); await js(`click(byLabel('Start'))`); await wait(600)
    const none = !(await js(`!!document.querySelector('.launcher .games')`)); await js(`esc()`); return none
  })
  await test('games shelf: click starts the game and closes the panel', async () => {
    await js(`esc()`); await wait(250); await js(`click(byLabel('Games'))`); await wait(500); await js(`__qa.clear()`)
    await js(`click(byLabel('Hades'))`); await wait(300)
    return (await has('launchGame', 'steam:1')) && !(await js(`!!document.querySelector('.games-panel')`))
  })
  await test('games shelf: Add button asks for a game', async () => { await js(`click(byLabel('Games'))`); await wait(500); await js(`click(byLabel('Add a game'))`); await wait(200); return has('addGame') })
  await test('games shelf: right-click -> Remove from games', async () => {
    await js(`esc()`); await wait(250); await js(`click(byLabel('Games'))`); await wait(500)
    await js(`document.querySelector('.gitem[aria-label="VALORANT"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 500, clientY: 400 }))`); await wait(250)
    await menuBtn('Remove from games'); await wait(500)
    return (await has('removeGame', 'riot:valorant')) && !(await js(`!!document.querySelector('.gitem[aria-label="VALORANT"]')`))
  })
  await test('games shelf: empty state tells how games get here', async () => {
    await js(`__qa.setGames([])`); await js(`esc()`); await wait(250); await js(`click(byLabel('Games'))`); await wait(600)
    return js(`!!document.querySelector('.games-empty')`)
  })
  await test('scenes: the shortcut moves on to Work and asks what you need', async () => {
    await js(`esc()`); await wait(200); await js(`__qa.emit('scene-cycle', true)`); await wait(500)
    const asked = (await sceneLabel()) === 'Scene: Work' && (await skin()) === 'none' && (await js(`!!document.querySelector('.work-pick') && document.querySelectorAll('.work-pick input').length === 4 && !byLabel('Weather') && !byLabel('Games')`))
    if (!asked) return false
    for (const name of ['Clock', 'Quick notes']) await js(`click([...document.querySelectorAll('.work-pick input')].find(i => i.parentElement.textContent.startsWith('${name}')))`)
    await js(`click([...document.querySelectorAll('.work-pick button')].find(b => b.textContent === 'Start working'))`); await wait(500)
    return js(`!document.querySelector('.work-pick') && !!document.querySelector('.work') && !document.querySelector('.work [aria-label="Clock and calendar"]') && !!document.querySelector('.work [aria-label="Focus timer"]') && !document.querySelector('.work [aria-label="Quick notes"]') && !!document.querySelector('.work [aria-label="Windows and clipboard"]')`)
  })
  await test('scenes: Work lists open windows and the clipboard; a click focuses / copies again', async () => {
    await js(`esc()`); await wait(250); await js(`click(byLabel('Work tools'))`); await wait(450); await js(`__qa.emit('clip', ['first copy', 'second'])`); await wait(300); await js(`__qa.clear()`)
    await js(`click(document.querySelector('.work .w-item.clip'))`); await js(`click(document.querySelector('.work .w-list .w-item:not(.clip)'))`); await wait(200)
    return (await has('copyClip', 'first copy')) && (await js(`calls().some(c => c[0] === 'focus')`))
  })
  await test('scenes: the focus timer starts a 25 minute timer', async () => {
    await js(`esc()`); await wait(250); await js(`click(byLabel('Work tools'))`); await wait(450); await js(`__qa.clear()`); await js(`click([...document.querySelectorAll('.work .seg-btn')].find(b => b.textContent === 'Focus 25 min'))`); await wait(200)
    return has('startTimer', 1500000, 'Focus')
  })
  await test('scenes: the Work button reopens the panel', async () => { await js(`esc()`); await wait(250); await js(`click(byLabel('Work tools'))`); await wait(400); return js(`!!document.querySelector('.work')`) })
  await test('scenes: Default brings the skin and the weather chip back', async () => {
    await pickScene('Default')
    return (await sceneLabel()) === 'Scene: Default' && (await skin()) === 'none' && (await js(`!!byLabel('Weather') && !byLabel('Games') && !byLabel('Work tools') && !document.querySelector('.work')`))
  })
  // ---- accent colour wheel, and the Gaming accent ----
  const wheelBtn = () => js(`click(byLabel('Pick any colour'))`)
  const openWheel = async () => { await js(`esc()`); await wait(250); await openSettings(); await wheelBtn(); await wait(300) }
  await test('accent wheel (Default): the wheel opens, a click on it picks a colour that becomes the accent', async () => {
    await openWheel()
    if (!(await js(`!!document.querySelector('.wheel .wheel-disc') && !!document.querySelector('.wheel .wheel-hex input')`))) return false
    // the right edge of the wheel is hue 90 (yellow-green); the click lands at the very edge, fully vivid
    await js(`(() => { const d = document.querySelector('.wheel-disc'), b = d.getBoundingClientRect(); const o = { bubbles: true, clientX: b.left + b.width - 2, clientY: b.top + b.height / 2, pointerId: 1, buttons: 1 }; d.dispatchEvent(new PointerEvent('pointerdown', o)) })()`); await wait(300)
    const acc = await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)
    const hex = await js(`document.querySelector('.wheel-hex input').value`)
    return /^#[0-9a-f]{6}$/.test(acc) && acc === hex && acc !== '#7cc4ff'
  })
  await test('accent wheel: typing a hex colour sets it', async () => {
    await openWheel(); await js(`setInput(document.querySelector('.wheel-hex input'), '#12ab34')`); await wait(300)
    return (await has('setSettings', { accent: '#12ab34' })) && (await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)) === '#12ab34'
  })
  await test('accent wheel: a half-typed hex is ignored until it is complete', async () => {
    await openWheel(); await js(`__qa.clear()`); await js(`setInput(document.querySelector('.wheel-hex input'), '#12ab')`); await wait(300)
    return !(await js(`calls().some(c => c[0] === 'setSettings' && 'accent' in c[1])`))
  })
  await test('accent wheel: the arrow keys turn the hue', async () => {
    await openWheel(); const before = await js(`document.querySelector('.wheel-hex input').value`)
    await js(`document.querySelector('.wheel-disc').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`); await wait(300)
    return (await js(`document.querySelector('.wheel-hex input').value`)) !== before
  })
  await test('gaming accent: in Gaming the row is "Gaming accent" with neon swatches, and a swatch recolours the neon look', async () => {
    await js(`esc()`); await wait(250); await pickScene('Gaming'); await js(`__qa.clear()`); await openSettings()
    const label = await js(`[...document.querySelectorAll('.settings .row')].find(r => r.textContent.startsWith('Gaming accent'))?.textContent`)
    await js(`click(byLabel('Accent #ff2bd6'))`); await wait(300)
    const neon = await js(`getComputedStyle(document.documentElement).getPropertyValue('--neon').trim()`)
    return !!label && (await has('setSettings', { gamingAccent: '#ff2bd6' })) && neon === '#ff2bd6' && !(await js(`calls().some(c => c[0] === 'setSettings' && 'accent' in c[1])`))
  })
  await test('gaming accent: the wheel colours the neon look too, and Default keeps its own accent', async () => {
    await openWheel(); await js(`setInput(document.querySelector('.wheel-hex input'), '#00aaff')`); await wait(300)
    const neon = await js(`getComputedStyle(document.documentElement).getPropertyValue('--neon').trim()`)
    await js(`esc()`); await wait(250); await pickScene('Default'); await wait(300)
    return neon === '#00aaff' && (await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)) !== '#00aaff' && !(await js(`!!document.documentElement.style.getPropertyValue('--neon')`))
  })
  await js(`esc()`)

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log('\n' + results.map(([n, r]) => `${r === 'PASS' ? 'PASS' : 'FAIL'}  ${n}${r === 'PASS' ? '' : '  -> ' + r}`).join('\n'))
  console.log(`\n${results.length - fails.length}/${results.length} passed; console errors: ${errors.length}`)
  errors.slice(0, 5).forEach((e) => console.log('  console.error:', e.slice(0, 160)))
  app.exit(fails.length ? 1 : 0)
})
