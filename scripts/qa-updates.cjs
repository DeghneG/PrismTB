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
  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed; console errors: ${errors.length}`)
  app.exit(fail || errors.length ? 1 : 0)
})
