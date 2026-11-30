// Offscreen QA: renders the built UI at 1440x810 in demo mode and screenshots states.
// Usage: electron scripts/qa.cjs <outDir>
const { app, BrowserWindow } = require('electron')
const path = require('path'), fs = require('fs')
const out = process.argv[2] || path.join(__dirname, '..', 'qa-out')
fs.mkdirSync(out, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 810, show: true, x: 0, y: 0, webPreferences: { offscreen: false, backgroundThrottling: false } })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  const shot = async (name) => { await wait(1300); fs.writeFileSync(path.join(out, name + '.png'), (await win.webContents.capturePage()).toPNG()) }

  await wait(3500)
  await shot('01-default')
  await js(`document.querySelectorAll('.dock .slot')[5].dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))`)
  // hover via CSS needs real pointer; emulate with input event
  win.webContents.sendInputEvent({ type: 'mouseMove', x: 730, y: 770 })
  await shot('02-hover')
  for (const [name, sel] of [['03-start', '[aria-label="Start"]'], ['04-search', '[aria-label="Search"]'], ['05-quick', '[aria-label="Network, volume and battery"]'], ['06-calendar', '[aria-label="Date and time"]'], ['07-settings', '[aria-label="Prism settings"]']]) {
    await js(`document.querySelector('${sel}').click()`)
    await shot(name)
    await js(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`)
    await wait(200)
  }
  await js(`document.querySelector('[aria-label="Search"]').click()`)
  await wait(300)
  await js(`(()=>{const i=document.querySelector('.launcher input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,'12*(3+4)');i.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await shot('08-search-results')
  await js(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`)
  for (const t of ['light', 'retro']) {
    await js(`document.documentElement.dataset.theme='${t}'`)
    await shot('09-theme-' + t)
  }
  await js(`document.documentElement.dataset.theme='dark'`)
  await win.setSize(1100, 810); await shot('10-narrow')
  app.quit()
})
