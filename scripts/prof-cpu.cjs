// Measures what the bar costs while idle, per condition. Usage: electron scripts/prof-cpu.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 520, show: true, x: 0, y: 300, frame: false, transparent: true, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false } })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(3000)
  await js(`window.byLabel = (l) => document.querySelector('[aria-label="' + l + '"]'); window.esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); undefined`)
  const pick = async (label) => { await js(`esc()`); await wait(200); await js(`byLabel('Pets').click()`); await wait(400); await js(`byLabel('${label}').click()`); await wait(300); await js(`esc()`); await wait(300) }
  const measure = async (name, ms = 6000) => {
    app.getAppMetrics(); await wait(500)
    const samples = []
    for (let i = 0; i < ms / 1000; i++) { await wait(1000); const m = app.getAppMetrics(); samples.push(m.reduce((a, p) => a + p.cpu.percentCPUUsage, 0)) }
    const by = {}; app.getAppMetrics().forEach((p) => { by[p.type] = (by[p.type] || 0) + p.cpu.percentCPUUsage })
    console.log(name.padEnd(46), 'total CPU of one core: ' + (samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(1) + '%')
  }
  await pick('No pet'); await measure('no pet, nothing else')
  await pick('Prism'); await measure('prism (default)')
  await pick('American bully'); await measure('american bully')
  await pick('Poro'); await measure('poro')
  await js(`import('/assets/' + [...document.scripts].map(s => s.src).find(Boolean)?.split('/').pop()).catch(()=>0); undefined`).catch(() => {})
  await pick('No pet')
  await js(`document.documentElement.style.setProperty('--blur', '0px'); undefined`)
  await measure('no pet, blur 0')
  console.log('GPU:', JSON.stringify(app.getGPUFeatureStatus()).slice(0, 160))
  app.exit(0)
})
