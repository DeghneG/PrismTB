// QA for the 3D monitor around the film: it appears, shows the live film on its screen, keeps the film's overlays on target,
// switches black/white, and the button shine moves. Usage: electron scripts/qa-monitor.cjs [--shots]
const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
app.commandLine.appendSwitch('use-angle', 'swiftshader')
app.commandLine.appendSwitch('enable-unsafe-swiftshader')
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.commandLine.appendSwitch('disable-renderer-backgrounding')

app.whenReady().then(async () => {
  const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) } }
  const win = new BrowserWindow({ width: 1440, height: 1000, show: true, x: 0, y: 0, webPreferences: { contextIsolation: true, backgroundThrottling: false, partition: 'qm-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'website', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(1500)
  await js(`document.querySelector('#film').scrollIntoView({ block: 'center' }); undefined`)
  const outDir = path.join(__dirname, '..', 'qa-out')
  const shot = async (name) => { if (!process.argv.includes('--shots')) return; fs.mkdirSync(outDir, { recursive: true }); const r = await js(`(() => { const b = document.querySelector('.s-mon').getBoundingClientRect(); return [b.x, b.y, b.width, b.height] })()`); fs.writeFileSync(path.join(outDir, 'mon-' + name + '.png'), (await win.webContents.capturePage({ x: Math.max(0, Math.round(r[0])), y: Math.max(0, Math.round(r[1])), width: Math.round(r[2]), height: Math.round(r[3]) })).toPNG()) }
  const waitScene = async (id, max = 40000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if ((await js(`document.querySelector('.s-film-frame').dataset.scene`)) === id) return true; await wait(150) } return false }

  await test('the monitor appears (WebGL layer and the film in front of it)', async () => { for (let i = 0; i < 40; i++) { if (await js(`!!document.querySelector('.s-mon.is-3d canvas') && !!document.querySelector('.s-mon.is-3d .s-mon-slot .s-film-frame')`)) return true; await wait(250) } return false })
  await shot('1-black')
  await test('the film keeps running on the screen', async () => { const a = await js(`document.querySelector('.s-film-bar i').style.width`); await wait(1500); return a !== (await js(`document.querySelector('.s-film-bar i').style.width`)) })
  await test('the screen sits flat in the middle of the monitor, with room for a bezel round it', async () => (await js(`(() => { const m = document.querySelector('.s-mon').getBoundingClientRect(), f = document.querySelector('.s-film-frame').getBoundingClientRect(); return f.width < m.width * 0.95 && f.left > m.left + 30 && f.right < m.right - 30 && f.top > m.top + 10 && f.bottom < m.bottom - 80 })()`)))
  await test('switching to White changes the monitor (and back)', async () => {
    await js(`[...document.querySelectorAll('.s-mon-tone button')].find(b => b.textContent.includes('White')).click(); undefined`); await wait(1200)
    const white = await js(`document.querySelector('.s-mon').dataset.tone === 'white' && document.querySelector('.s-mon-tone [aria-checked=true]').textContent.includes('White')`)
    await shot('2-white')
    await js(`[...document.querySelectorAll('.s-mon-tone button')].find(b => b.textContent.includes('Black')).click(); undefined`); await wait(1000)
    return white && (await js(`document.querySelector('.s-mon').dataset.tone === 'black'`))
  })
  await test('the camera, cursor and drawn outline stay on target through the monitor', async () => {
    if (!(await waitScene('hover'))) return false; await wait(2700); await shot('3-hover')
    return await js(`(() => { const o = document.querySelector('.s-mon-slot [data-app="browser"]'); const box = document.querySelector('.s-film-mg .mg-box'); const cur = document.querySelector('.s-film-cursor'); if (!o || !box || !cur) return false; const pv = document.querySelector('.s-mon-slot .slot.force-hover .preview').getBoundingClientRect(), b = box.getBoundingClientRect(); const cc = cur.getBoundingClientRect(); return Math.abs((pv.left + pv.width / 2) - (b.left + b.width / 2)) < 16 && Math.abs((pv.top + pv.height / 2) - (b.top + b.height / 2)) < 20 && cc.width > 0 })()`)
  })
  await test('the shine on the end-card button sweeps (it moves between looks and is not parked)', async () => {
    if (!(await waitScene('outro'))) return false; await wait(2000)
    const xs = []; for (let i = 0; i < 14; i++) { xs.push(await js(`(() => { const e = document.querySelector('.s-film-cta i'), b = document.querySelector('.s-film-cta'); if (!e) return null; const r = e.getBoundingClientRect(), c = b.getBoundingClientRect(); return Math.round(((r.left + r.width / 2) - c.left) / c.width * 100) })()`)); await wait(150) }
    await shot('4-end')
    const v = xs.filter((x) => x !== null); return Math.max(...v) - Math.min(...v) > 60
  })
  await test('the monitor returns to a flat film on a phone-width window', async () => {
    win.setSize(600, 1000); await wait(1500)
    return !(await js(`!!document.querySelector('.s-mon.is-3d')`)) && (await js(`!!document.querySelector('.s-mon .s-film-frame')`))
  })

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed; console errors: ${errors.length}`)
  if (errors.length) console.log(errors.slice(0, 4).join('\n'))
  app.exit(fail ? 1 : 0)
})
