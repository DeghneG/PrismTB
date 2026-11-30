// Screenshots each bar style (demo data) so the look can be reviewed. Usage: electron scripts/qa-styles.cjs <outDir>
const { app, BrowserWindow } = require('electron')
const path = require('path'), fs = require('fs')
const out = process.argv[2] || path.join(__dirname, '..', 'qa-out')
fs.mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 810, show: true, x: 0, y: 0, webPreferences: { backgroundThrottling: false } })
  const url = path.join(__dirname, '..', 'dist', 'index.html')
  const shot = async (name) => { await wait(3200); fs.writeFileSync(path.join(out, name + '.png'), (await win.webContents.capturePage()).toPNG()) }
  const set = async (s) => { await win.loadFile(url); await win.webContents.executeJavaScript(`localStorage.setItem('prism-settings', JSON.stringify(${JSON.stringify(s)}))`); await win.loadFile(url) }
  await set({ style: 'islands' }); await shot('style-islands')
  await set({ style: 'bar', opacity: 55 }); await shot('style-bar')
  await set({ style: 'clear' }); await shot('style-clear')
  await set({ style: 'bar', opacity: 55 }); await win.webContents.executeJavaScript(`document.querySelector('[aria-label="Prism settings"]').click()`); await shot('settings-panel')
  app.quit()
})
