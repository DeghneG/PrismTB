// Focused QA for the skins. Usage: electron scripts/qa-skins.cjs   (also writes qa-out/skins.png: the five bars side by side)
const { app, BrowserWindow, nativeImage } = require('electron')
const path = require('path'), fs = require('fs')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// A screenshot of an off-screen window can hang forever: the pictures are a bonus, so give each one a few seconds.
const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('screenshot timed out')), ms))])
const results = []
app.disableHardwareAcceleration()

const SKINS = ['mono-black', 'mono-white', 'camo', 'retro-8bit', 'christmas']
const NAMES = { 'mono-black': 'Mono Black', 'mono-white': 'Mono White', camo: 'Camo', 'retro-8bit': 'Retro 8-bit', christmas: 'Christmas' }

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 810, useContentSize: true, show: true, x: 0, y: 0, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qs-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(2500)
  await js(`__qa.emit('windows', { windows: [
    { id: 11, title: 'Docs', name: 'File Explorer', exe: 'C:\\\\Windows\\\\explorer.exe' },
    { id: 12, title: 'Tab', name: 'Chrome', exe: 'C:\\\\chrome.exe' },
    { id: 13, title: 'App.jsx', name: 'Code', exe: 'C:\\\\Code.exe' } ], activeId: 13 }); undefined`)
  await js(`__qa.emit('nowplaying', { title: 'Track title', artist: 'Artist', status: 'Playing' }); __qa.emit('stats', { cpu: 18, ram: 45 }); undefined`)
  await wait(500)
  const test = async (n, fn) => { try { results.push([n, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([n, 'FAIL ' + String(e.message || e).slice(0, 80)]) } }
  const root = (k) => js(`document.documentElement.dataset.${k} ?? null`)
  const cs = (sel, prop, pseudo) => js(`getComputedStyle(document.querySelector(${JSON.stringify(sel)}), ${JSON.stringify(pseudo || null)}).${prop}`)
  const pickSkin = async (name) => {
    await js(`document.querySelector('[aria-label="Prism settings"]').click()`); await wait(400)
    await js(`[...document.querySelectorAll('.skin-grid button')].find(b => b.textContent === ${JSON.stringify(name)}).click()`); await wait(350)
    await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(300)
  }

  await js(`document.querySelector('[aria-label="Prism settings"]').click()`); await wait(400)
  await test('picker: Default plus the five skins are offered', async () => (await js(`[...document.querySelectorAll('.skin-grid button')].map(b => b.textContent).join('|')`)) === 'Default|Mono Black|Mono White|Camo|Retro 8-bit|Christmas')
  await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(300)
  await test('default: no skin is applied', async () => (await root('skin')) === null && (await root('style')) === 'islands')

  const shots = []
  for (const id of SKINS) {
    await pickSkin(NAMES[id])
    await test(`${NAMES[id]}: skin is applied and the chosen style is kept (Islands)`, async () => (await root('skin')) === id && (await root('style')) === 'islands' && (await cs('.strip', 'display')) === 'none')
    await test(`${NAMES[id]}: the skin supplies its own accent (the Accent setting is off)`, async () => (await js(`document.documentElement.style.getPropertyValue('--accent')`)) === '')
    await test(`${NAMES[id]}: Islands paints each island in the skin`, async () => { const bg = await cs('.dock', 'backgroundImage', '::before'); const c = await cs('.dock', 'backgroundColor', '::before'); return bg !== 'none' || c !== 'rgba(0, 0, 0, 0)' })
    const setStyle = async (n) => { await js(`document.querySelector('[aria-label="Prism settings"]').click()`); await wait(350); await js(`[...document.querySelectorAll('.settings .seg button')].find(b => b.textContent === ${JSON.stringify(n)}).click()`); await wait(300); await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(250) }
    await setStyle('Bar')
    await test(`${NAMES[id]}: Bar paints the full-width strip, islands go flat`, async () => { const bg = await cs('.strip', 'backgroundImage', '::before'); const c = await cs('.strip', 'backgroundColor', '::before'); const dock = await cs('.dock', 'backgroundImage', '::before'); return (await cs('.strip', 'display')) === 'block' && (bg !== 'none' || c !== 'rgba(0, 0, 0, 0)') && dock === 'none' })
    await setStyle('Clear')
    await test(`${NAMES[id]}: Clear text is light and has a dark halo, so it reads on a dark or a light desktop`, async () => { const col = await cs('.chip b', 'color'); const sh = await cs('.chip b', 'textShadow'); const rgb = col.match(/[0-9]+/g).map(Number); const light = (rgb[0] + rgb[1] + rgb[2]) / 3 > 170; return light && sh !== 'none' && sh.includes('rgba(0, 0, 0') })
    await test(`${NAMES[id]}: Clear system buttons (Search...) are light too, not lost on a dark desktop`, async () => { const rgb = (await cs('.tb-btn[data-app="search"]', 'color')).match(/[0-9]+/g).map(Number); return (rgb[0] + rgb[1] + rgb[2]) / 3 > 170 })
    if (id === 'mono-white') await test('Mono White in Clear: the Start menu keeps dark text on its light panel (not white on white)', async () => { await js(`document.querySelector('[aria-label="Start"]').click()`); await wait(600); const r = await js(`(() => { const t = getComputedStyle(document.querySelector('.launcher .pitem span:last-child')).color; const p = getComputedStyle(document.querySelector('.launcher')).backgroundImage; return t + '|' + p })()`); await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(300); const rgb = r.split('|')[0].match(/[0-9]+/g).map(Number); return (rgb[0] + rgb[1] + rgb[2]) / 3 < 110 && !r.includes('rgba(255, 255, 255, 0.9') })
    await test(`${NAMES[id]}: Clear removes every background but keeps the skin's tiles`, async () => (await cs('.dock', 'backgroundImage')) === 'none' && (await cs('.strip', 'backgroundImage')) === 'none' && ((await cs('.tb-btn[data-app="explorer"]', 'backgroundImage')) !== 'none' || (await cs('.tb-btn[data-app="explorer"]', 'backgroundColor')) !== 'rgba(0, 0, 0, 0)'))
    await setStyle('Islands')
    await test(`${NAMES[id]}: the selected Style button is readable (text differs from its fill)`, async () => { await js(`document.querySelector('[aria-label="Prism settings"]').click()`); await wait(350); const r = await js(`(() => { const b = document.querySelector('.settings .seg button.on'); const s = getComputedStyle(b); return s.color + '|' + s.backgroundColor })()`); await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(250); const [fg, bg] = r.split('|'); return fg !== bg })
    if (id !== 'retro-8bit') await test(`${NAMES[id]}: app tiles use the skin's tile fill`, async () => { const bg = await cs('.tb-btn[data-app="explorer"]', 'backgroundImage'); return bg.includes('linear-gradient') })
    await test(`${NAMES[id]}: pixel icons stay hidden`, async () => (await cs('.tb-btn[data-app="browser"] svg.px', 'display')) === (id === 'retro-8bit' ? 'block' : 'none'))
    await js(`window.scrollTo(0, 0); undefined`)
    try { const img = await within(win.webContents.capturePage({ x: 0, y: 810 - 70, width: 1440, height: 70 }), 6000); shots.push({ id, uri: img.toDataURL() }) } catch { /* no picture for this skin */ }
  }

  await pickSkin('Retro 8-bit')
  await test('Retro 8-bit: text uses the VT323 pixel font and the clock uses Press Start 2P', async () => (await cs('.chip b', 'fontFamily')).includes('VT323') && (await cs('.chip.date b', 'fontFamily')).includes('Press Start 2P'))
  await test('Retro 8-bit: the VT323 font really loads', async () => js(`document.fonts.load("19px VT323").then(f => f.length > 0)`))
  await test('Retro 8-bit: each app has its own flat tile color and square corners', async () => (await cs('.tb-btn[data-app="explorer"]', 'backgroundColor')) === 'rgb(222, 199, 62)' && (await cs('.tb-btn[data-app="code"]', 'backgroundColor')) === 'rgb(49, 235, 26)' && (await cs('.tb-btn[data-app="explorer"]', 'borderRadius')) === '0px')
  await test('Retro 8-bit: Start keeps its icon (it has no pixel version)', async () => (await cs('.tb-btn[data-app="start"] svg.line', 'display')) !== 'none')
  await test('Retro 8-bit: the line icon is replaced by the pixel icon', async () => (await cs('.tb-btn[data-app="explorer"] svg.line', 'display')) === 'none')

  // Glass opacity, Glass blur and Size work with a skin
  await pickSkin('Mono Black')
  const setRange = async (label, v) => { await js(`document.querySelector('[aria-label="Prism settings"]').click()`); await wait(350); await js(`(() => { const r = [...document.querySelectorAll('.settings .row')].find(x => x.textContent.startsWith(${JSON.stringify(label)})).querySelector('input[type=range]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, ${v}); r.dispatchEvent(new Event('input', { bubbles: true })) })()`); await wait(300); await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(250) }
  await test('skins: lowering Glass opacity fades the skin paint but not the text on it', async () => { await setRange('Glass opacity', 20); return Number(await cs('.dock', 'opacity', '::before')) < 0.5 && Number(await cs('.chip b', 'opacity')) === 1 && (await cs('.dock', 'backgroundImage')) === 'none' && (await cs('.dock', 'backgroundColor')) === 'rgba(0, 0, 0, 0)' })
  await test('skins: Glass opacity 100 shows the skin as designed and 60 is in between', async () => { await setRange('Glass opacity', 60); const mid = Number(await cs('.dock', 'opacity', '::before')); await setRange('Glass opacity', 100); return mid > 0.5 && mid < 0.7 && Number(await cs('.dock', 'opacity', '::before')) === 1 })
  await test('skins: Glass blur reaches the skin (backdrop blur follows the slider)', async () => { await setRange('Glass blur', 12); return (await cs('.dock', 'backdropFilter')).includes('blur(12px)') })
  await js(`window.prism.setSettings({ opacity: 70, blur: 40 }); undefined`)
  await pickSkin('Mono White')
  await test('Mono White: dark text on a light bar', async () => (await cs('.chip b', 'color')) === 'rgb(17, 17, 17)')
  await pickSkin('Christmas')
  await test('Christmas: candy-stripe separators are 4px wide', async () => (await cs('.sep', 'width')) === '4px')
  await pickSkin('Default')
  await test('back to Default: the skin and its overrides are gone and the accent returns', async () => (await root('skin')) === null && (await root('style')) === 'islands' && (await js(`document.documentElement.style.getPropertyValue('--accent')`)) !== '')
  await test('an unknown skin name falls back to Default', async () => { await js(`window.prism.setSettings({ skin: 'nonsense' }); undefined`); return (await root('skin')) === null })

  // composite of the five bars, for a human look
  if (shots.length === SKINS.length) try {
  const comp = new BrowserWindow({ width: 1440, height: 5 * 84, useContentSize: true, show: true, x: 0, y: 0 })
  const html = '<body style="margin:0;overflow:hidden;background:#222;font:12px Segoe UI;color:#ccc">' + shots.map((s) => `<div style="height:84px;position:relative"><div style="padding:2px 6px">${NAMES[s.id]}</div><img src="${s.uri}" style="position:absolute;left:0;top:14px;width:1440px;height:70px"></div>`).join('') + '</body>'
  await comp.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)); await wait(800)
  fs.writeFileSync(path.join(__dirname, '..', 'qa-out', 'skins.png'), (await within(comp.webContents.capturePage(), 6000)).toPNG())
  } catch { /* the picture is optional */ }

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log(results.map(([n, r]) => (r === 'PASS' ? 'PASS' : 'FAIL') + '  ' + n + (r === 'PASS' ? '' : '  -> ' + r)).join(String.fromCharCode(10)))
  console.log(`${results.length - fails.length}/${results.length} passed; console errors: ${errors.length}`)
  errors.slice(0, 3).forEach((e) => console.log('  console.error:', e.slice(0, 140)))
  app.exit(fails.length ? 1 : 0)
})
