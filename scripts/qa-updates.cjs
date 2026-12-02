// Focused QA for the Settings "Updates" row. Usage: electron scripts/qa-updates.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 80)]) } }
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qu-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(2500)
  await js(`document.querySelector('[aria-label="Prism settings"]').click()`)
  await wait(500)
  const line = () => js(`(document.querySelector('[data-update]') || {}).textContent || ''`)
  const btn = () => js(`(() => { const r = [...document.querySelectorAll('.settings .row')].find(x => x.textContent.startsWith('Updates')); const b = r && r.querySelector('button'); return b ? b.textContent + (b.disabled ? ' (disabled)' : '') : '' })()`)
  const emit = async (st) => { await js(`__qa.emit('update', ${JSON.stringify(st)}); undefined`); await wait(250) }
  const base = { version: '0.1.0', next: null, percent: 0, error: null }
  await test('shows the version and that you are up to date', async () => (await line()).includes('0.1.0') && (await line()).includes('up to date') && (await btn()) === 'Check now')
  await test('Check now asks the app to check', async () => { await js(`[...document.querySelectorAll('.settings .row button')].find(b => b.textContent === 'Check now').click()`); await wait(200); return (await js(`JSON.parse(window.__qa.calls()).some(c => c[0] === 'updateCheck')`)) })
  await test('checking disables the button', async () => { await emit({ ...base, status: 'checking' }); return (await btn()).includes('disabled') })
  await test('downloading shows the new version and progress', async () => { await emit({ ...base, status: 'downloading', next: '0.2.0', percent: 42 }); const l = await line(); return l.includes('0.2.0') && l.includes('42%') })
  await test('ready offers Restart to update, which installs', async () => { await emit({ ...base, status: 'ready', next: '0.2.0', percent: 100 }); if ((await btn()) !== 'Restart to update') return false; await js(`[...document.querySelectorAll('.settings .row button')].find(b => b.textContent === 'Restart to update').click()`); await wait(200); return (await js(`JSON.parse(window.__qa.calls()).some(c => c[0] === 'updateInstall')`)) })
  await test('an error is shown plainly and can be retried', async () => { await emit({ ...base, status: 'error', error: 'offline' }); return (await line()).includes('Could not check') && (await btn()) === 'Check now' })
  await test('the portable/dev build says updates are for the installed version and has no button', async () => { await emit({ ...base, status: 'unsupported' }); return (await line()).includes('installed') && (await btn()) === '' })
  await test('opening PrismTB a second time opens Settings', async () => { await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); undefined`); await wait(300); await js(`__qa.emit('open-settings'); undefined`); await wait(500); return (await js(`!!document.querySelector('.settings')`)) })
  const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
  await js(`document.querySelector('.settings .close, [aria-label="Close"]')?.click(); undefined`)
  await wait(300)
  await test('now playing shows the album cover instead of the equalizer bars', async () => { await js(`__qa.emit('nowplaying', { title: 'Song', artist: 'Band', status: 'Playing', art: '${px}' }); undefined`); await wait(300); return (await js(`!!document.querySelector('.chip.np img.np-art')`)) && !(await js(`!!document.querySelector('.chip.np .eq')`)) })
await test('the Now playing window shows cover, title, artist, time and the media buttons', async () => { await js(`__qa.emit('nowplaying', { title: 'Pwede Ba', artist: 'Soapdish', status: 'Playing', art: '${px}', pos: 61, dur: 200 }); undefined`); await wait(300); return (await js(`(() => { const c = document.querySelector('.np-card'); if (!c) return false; const t = c.textContent; return !!c.querySelector('img.np-card-art') && t.includes('Pwede Ba') && t.includes('Soapdish') && t.includes('1:0') && t.includes('3:20') && c.querySelectorAll('.np-card-ctl button').length === 3 })()`)) })
  await test('hovering the chip opens the window; the buttons send media keys', async () => {
    await js(`document.querySelector('.np-wrap').dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); undefined`)
    const pt = await js(`(() => { const r = document.querySelector('.chip.np').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] })()`)
    win.webContents.sendInputEvent({ type: 'mouseMove', x: pt[0], y: pt[1] }); await wait(900)
    const shown = await js(`getComputedStyle(document.querySelector('.np-card')).opacity === '1'`)
    await js(`document.querySelectorAll('.np-card-ctl button')[1].click(); document.querySelectorAll('.np-card-ctl button')[2].click(); document.querySelectorAll('.np-card-ctl button')[0].click(); undefined`); await wait(200)
    const keys = await js(`JSON.parse(window.__qa.calls()).filter(c => c[0] === 'mediaKey' && c[1] !== 'warm').map(c => c[1]).join()`)
    return shown && keys === 'playpause,next,prev'
  })
  await test('pausing keeps the time where it was (it does not jump back), and play resumes from there', async () => {
    await js(`__qa.emit('nowplaying', { title: 'Pwede Ba', artist: 'Soapdish', status: 'Playing', art: null, pos: 100, dur: 200 }); undefined`); await wait(2600)
    const t = () => js(`(() => { const m = document.querySelector('.np-card-time span').textContent.split(':'); return +m[0] * 60 + +m[1] })()`)
    const before = await t()
    await js(`document.querySelectorAll('.np-card-ctl button')[1].click(); undefined`); await wait(150)
    const paused = await t(); await wait(1500); const still = await t()
    await js(`document.querySelectorAll('.np-card-ctl button')[1].click(); undefined`); await wait(1600); const resumed = await t()
    return before >= 101 && paused >= before && paused <= before + 1 && still === paused && resumed > still
  })
  await test('opening the chip warms the media helper'.replace('opening', 'hovering'), async () => (await js(`JSON.parse(window.__qa.calls()).some(c => c[0] === 'mediaKey' && c[1] === 'warm')`)))
  await test('with nothing playing there is no window', async () => { await js(`__qa.emit('nowplaying', {}); undefined`); await wait(300); return !(await js(`!!document.querySelector('.np-card')`)) })
  await test('without a cover the equalizer bars stay', async () => { await js(`__qa.emit('nowplaying', { title: 'Song', artist: 'Band', status: 'Playing', art: null }); undefined`); await wait(300); return (await js(`!!document.querySelector('.chip.np .eq')`)) && !(await js(`!!document.querySelector('.chip.np img.np-art')`)) })
  await test('hovering the bell rings it (the bell and clapper swing)', async () => { const r = await js(`(() => { const b = document.querySelector('.bell').getBoundingClientRect(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)] })()`); win.webContents.sendInputEvent({ type: 'mouseMove', x: r[0] - 4, y: r[1] }); win.webContents.sendInputEvent({ type: 'mouseMove', x: r[0], y: r[1] }); await wait(300); const n = await js(`getComputedStyle(document.querySelector('.bell-body')).animationName + '|' + getComputedStyle(document.querySelector('.bell-clap')).animationName`); return n === 'bell-ring|bell-clap' })
  await test('the bell is still when the pointer is elsewhere', async () => { win.webContents.sendInputEvent({ type: 'mouseMove', x: 5, y: 5 }); await wait(300); return (await js(`getComputedStyle(document.querySelector('.bell-body')).animationName`)) === 'none' })
  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed; console errors: ${errors.length}`)
  app.exit(fail || errors.length ? 1 : 0)
})
