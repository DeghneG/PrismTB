// Focused QA for click responsiveness. Usage: electron scripts/qa-clicks.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qk-' + Date.now() } })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(2500)
  const results = []
  const test = async (n, fn) => { try { results.push([n, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([n, 'FAIL ' + e.message]) } }
  const move = (sel, n) => js(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); const r = el.getBoundingClientRect(); for (let i = 0; i < ${n}; i++) el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.left + 5 + (i % 10), clientY: r.top + 5 })) })()`)
  const calls = () => js(`JSON.parse(__qa.ignoreCalls())`)

  await move('.dock', 300)
  await test('300 mouse moves over the dock send one message, not 300', async () => { const c = await calls(); return c.length === 1 && c[0] === false })
  await move('body', 300)
  await test('300 more moves over empty space add just one (back to click-through)', async () => { const c = await calls(); return c.length === 2 && c[1] === true })
  await move('.dock', 50); await move('.dock', 50)
  await test('re-entering the bar sends exactly one more', async () => (await calls()).length === 3)

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log(results.map(([n, r]) => (r === 'PASS' ? 'PASS' : 'FAIL') + '  ' + n + (r === 'PASS' ? '' : '  -> ' + r)).join(String.fromCharCode(10)))
  console.log(results.length - fails.length + '/' + results.length + ' passed')
  app.exit(fails.length ? 1 : 0)
})
