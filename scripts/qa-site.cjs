// Screenshots the built website at several sizes. Usage: electron scripts/qa-site.cjs [outDir]
// Build it first: npm run build:site
const { app, BrowserWindow } = require('electron')
const path = require('path'), fs = require('fs')
const out = process.argv[2] || path.join(__dirname, '..', 'qa-out', 'site')
fs.mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, useContentSize: true, webPreferences: { backgroundThrottling: false } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  const js = (c) => win.webContents.executeJavaScript(c)
  const shot = async (name) => { await wait(900); try { fs.writeFileSync(path.join(out, name + '.png'), (await win.webContents.capturePage()).toPNG()) } catch (e) { console.log('capture failed:', name, e.message) } }
  const load = async () => { await win.loadFile(path.join(__dirname, '..', 'website', 'dist', 'index.html')); await wait(2600) }
  const scrollTo = (id) => js(`(() => { const el = document.getElementById('${id}'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 0); })()`)

  await load()
  await shot('01-hero')
  for (const id of ['taskbar', 'glance', 'looks', 'monitors', 'safe', 'download', 'faq']) { await scrollTo(id); await wait(500); await shot('02-' + id) }
  await js('window.scrollTo(0, document.body.scrollHeight)'); await shot('03-footer')

  // the bar's own panels, opened from the page
  await js('window.scrollTo(0, 0)'); await wait(300)
  for (const p of ['start', 'quick', 'calendar']) {
    await js(`window.dispatchEvent(new CustomEvent('prismtb:panel', { detail: '${p}' }))`); await shot('04-panel-' + p)
    await js(`window.dispatchEvent(new CustomEvent('prismtb:panel', { detail: null }))`)
  }

  // narrower viewports
  for (const [w, h] of [[1024, 760], [390, 800]]) {
    win.setContentSize(w, h); await load(); await shot(`05-hero-${w}`)
    await scrollTo('looks'); await wait(400); await shot(`05-looks-${w}`)
  }
  console.log('console errors:', errors.length); errors.slice(0, 5).forEach((e) => console.log('  ', e.slice(0, 160)))
  app.quit()
})
