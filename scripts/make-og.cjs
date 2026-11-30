// Renders the website's share image (website/public/og.png, 1200x630) from the built page. Build first: npm run build:site
// The page is rendered at 1600x840 so the whole hero and a full bar fit, then scaled down to the 1200x630 share size.
const { app, BrowserWindow } = require('electron')
const fs = require('fs'), path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1600, height: 840, show: true, x: 0, y: 0, useContentSize: true, webPreferences: { backgroundThrottling: false, partition: 'og-' + Date.now() } })
  await win.loadFile(path.join(__dirname, '..', 'website', 'dist', 'index.html'))
  await win.webContents.insertCSS('html { scrollbar-width: none; } ::-webkit-scrollbar { display: none; }')
  await wait(3200)
  // hide the hint pill (it only exists to invite a first click)
  await win.webContents.executeJavaScript(`document.querySelector('.bar-host .dock').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`)
  await wait(500)
  const img = (await win.webContents.capturePage()).resize({ width: 1200, height: 630, quality: 'best' })
  fs.writeFileSync(path.join(__dirname, '..', 'website', 'public', 'og.png'), img.toPNG())
  console.log('wrote website/public/og.png', img.getSize())
  app.quit()
})
