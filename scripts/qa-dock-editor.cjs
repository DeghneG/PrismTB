// Focused QA for the Settings "Dock" editor (add / remove / reorder / reset). Usage: electron scripts/qa-dock-editor.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 80)]) } }
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qe-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(2500)
  await js(`document.querySelector('[aria-label="Prism settings"]').click()`)
  await wait(500)
  const rows = () => js(`[...document.querySelectorAll('.de-row')].map(r => r.dataset.pin).join(',')`)
  const tiles = () => js(`[...document.querySelectorAll('[data-group="pinned"] .tb-btn')].map(b => b.getAttribute('aria-label')).join(',')`)
  const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`)

  await test('editor lists the 7 default apps', async () => (await rows()).split(',').length === 7)
  await test('Add app opens a searchable list of installed apps', async () => { await click('.de-actions .seg-btn'); await wait(400); return (await js(`document.querySelectorAll('.de-pick').length`)) === 8 })
  await test('searching narrows the list', async () => { await js(`(() => { const i = document.querySelector('.de-search'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'spot'); i.dispatchEvent(new Event('input', { bubbles: true })) })()`); await wait(250); return (await js(`document.querySelectorAll('.de-pick').length`)) === 1 })
  await test('picking Spotify replaces the generic Music tile in the same spot, with its own name', async () => { await click('.de-pick'); await wait(600); const r = (await rows()).split(','); return r.length === 7 && r[5] === 'c:c:/fake/spotify.exe' && (await tiles()).includes('Spotify') })
  await test('the new app shows its real icon on the dock', async () => (await js(`!!document.querySelector('[data-group="pinned"] .tb-btn[aria-label="Spotify"] img.app-icon')`)))
  await test('adding the same app again does not duplicate it', async () => { await click('.de-pick'); await wait(500); return (await rows()).split(',').length === 7 })
  await test('Move up reorders the dock', async () => { const before = (await rows()).split(','); await click('.de-row:last-child [aria-label^="Move"][aria-label$="up"]'); await wait(500); const after = (await rows()).split(','); return after[after.length - 2] === before[before.length - 1] })
  await test('Remove takes an app off the dock', async () => { await click('.de-row:last-child [aria-label^="Remove"]'); await wait(500); return (await rows()).split(',').length === 6 })
  await test('Reset to defaults restores the original seven', async () => { await js(`[...document.querySelectorAll('.de-actions .seg-btn')].find(b => b.textContent === 'Reset to defaults').click()`); await wait(500); return (await rows()).split(',').length === 7 && !(await tiles()).includes('Spotify') })

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed; console errors: ${errors.length}`)
  app.exit(fail || errors.length ? 1 : 0)
})
