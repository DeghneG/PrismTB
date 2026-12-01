// QA for the website's commercial: plays it for real, checks each scene, the camera, pause and the sound button. Usage: electron scripts/qa-film.cjs [--shots]
const { app, BrowserWindow } = require('electron')
const path = require('path')
const fs = require('fs')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
app.disableHardwareAcceleration()
// keep animating when another window (a full-screen game, say) covers the test window: GSAP runs on animation frames
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.commandLine.appendSwitch('disable-renderer-backgrounding')

app.whenReady().then(async () => {
  const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) } }
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, webPreferences: { contextIsolation: true, backgroundThrottling: false, partition: 'qf-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'website', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(1500)
  await js(`document.querySelector('#film').scrollIntoView({ block: 'center' }); undefined`)
  await wait(800)
  const scene = () => js(`document.querySelector('.s-film-frame').dataset.scene`)
  const outDir = path.join(__dirname, '..', 'qa-out')
  const shot = async (name) => { if (!process.argv.includes('--shots')) return; fs.mkdirSync(outDir, { recursive: true }); const r = await js(`(() => { const b = document.querySelector('.s-film-frame').getBoundingClientRect(); return [b.x, b.y, b.width, b.height] })()`); const img = await win.webContents.capturePage({ x: Math.round(r[0]), y: Math.round(r[1]), width: Math.round(r[2]), height: Math.round(r[3]) }); fs.writeFileSync(path.join(outDir, 'film-' + name + '.png'), img.toPNG()) }
  const waitScene = async (id, max = 70000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if ((await scene()) === id) return true; await wait(250) } return false }

  const camScale = () => js(`new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.s-film-cam')).transform).a`)
  const inView = (sel) => js(`(() => { const v = document.querySelector('.s-film-view').getBoundingClientRect(); const e = document.querySelector('.s-film-view ${sel}'); if (!e) return false; const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return x > v.left && x < v.right && y > v.top && y < v.bottom })()`)

  await test('the commercial starts on its own with the cold open (words on black)', async () => { await wait(700); return (await scene()) === 'open' && (await js(`!!document.querySelector('.s-film-slam')`)) })
  await shot('1-open')
  await test('the controls are there: pause and sound, sound starts off', async () => (await js(`document.querySelectorAll('.s-film-ctl button').length`)) === 2 && (await js(`document.querySelector('[aria-label="Turn the sound on"]').getAttribute('aria-pressed')`)) === 'false')
  await test('pause freezes the film and play resumes it', async () => {
    await js(`document.querySelector('[aria-label="Pause the film"]').click()`)
    const w1 = await js(`document.querySelector('.s-film-bar i').style.width`); await wait(1200); const w2 = await js(`document.querySelector('.s-film-bar i').style.width`)
    await js(`document.querySelector('[aria-label="Play the film"]').click()`); await wait(1000)
    const w3 = await js(`document.querySelector('.s-film-bar i').style.width`)
    return w1 === w2 && w3 !== w2
  })
  await test('turning the sound on and off flips the button', async () => { await js(`document.querySelector('[aria-label="Turn the sound on"]').click()`); await wait(300); const on = await js(`document.querySelector('[aria-label="Turn the sound off"]').getAttribute('aria-pressed')`) === 'true'; await js(`document.querySelector('[aria-label="Turn the sound off"]').click()`); await wait(200); return on && (await js(`!!document.querySelector('[aria-label="Turn the sound on"]')`)) })

  await test('scene: the camera zooms in on the left island with a text super, and the CPU number counts up', async () => { if (!(await waitScene('bar'))) return false; await wait(250); const early = await js(`parseInt((document.querySelector('.s-film-view .island.side.left')?.textContent.match(/CPU (\\d+)%/) || [])[1] || '-1')`); await wait(900); const later = await js(`parseInt((document.querySelector('.s-film-view .island.side.left')?.textContent.match(/CPU (\\d+)%/) || [])[1] || '-1')`); if (!(early >= 0 && later > early)) return false; await shot('2-bar-left'); return (await camScale()) > 1.5 && (await inView('.island.side.left')) && (await js(`!!document.querySelector('.s-film-super-t')`)) })
  await test('motion graphics: a line and an outline are drawn round the subject', async () => { for (let i = 0; i < 12; i++) { if (await js(`(() => { const b = document.querySelector('.s-film-mg .mg-box'), l = document.querySelector('.s-film-mg .mg-line'); return !!b && !!l && parseFloat(getComputedStyle(b).strokeDashoffset) < 0.05 && (l.getAttribute('d') || '').startsWith('M') })()`)) return true; await wait(100) } return false })
  await test('scene: the camera pans to the dock, then the right island', async () => { await wait(800); const dock = await inView('.island.dock'); await wait(1100); await shot('3-bar-right'); return dock && (await js(`(() => { const v = document.querySelector('.s-film-view').getBoundingClientRect(); const e = [...document.querySelectorAll('.s-film-view .island.side.right')].pop().getBoundingClientRect(); return e.left + e.width / 2 > v.left && e.left + e.width / 2 < v.right })()`)) })
  await test('scene: hover shows the app preview in shot, with the cursor', async () => { if (!(await waitScene('hover'))) return false; await wait(2100); await shot('4-hover'); return (await inView('.slot.force-hover .preview')) && (await js(`document.querySelector('.s-film-cursor').classList.contains('show')`)) })
  await test('scene: the Start menu opens', async () => { if (!(await waitScene('start'))) return false; await wait(1400); await shot('5-start'); return (await js(`!!document.querySelector('.s-film-frame .panel')`)) })
  await test('scene: the dock right-click menu opens in shot', async () => { if (!(await waitScene('dock'))) return false; await wait(1800); await shot('6-dock'); return (await inView('.ctx')) })
  await test('scene: the looks cut through styles and skins', async () => { if (!(await waitScene('looks'))) return false; await wait(2400); await shot('7-looks'); const skin = await js(`document.querySelector('.s-film-frame [data-skin]')?.dataset.skin || ''`); await wait(1000); await shot('8-looks-xmas'); return skin === 'camo' || skin === 'retro-8bit' })
  await test('scene: the end card shows the call to action', async () => { if (!(await waitScene('outro'))) return false; await wait(2600); await shot('9-end'); return (await js(`document.querySelectorAll('.s-film-points li').length`)) === 3 && (await js(`!!document.querySelector('.s-film-cta')`)) })
  await test('subtitles show the spoken line', async () => (await js(`document.querySelector('.s-film-sub')?.textContent || ''`)).includes('Get PrismTB'))
  await test('the commercial loops back to the start', async () => await waitScene('open', 12000))

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed; console errors: ${errors.length}`)
  if (errors.length) console.log(errors.slice(0, 3).join('\n'))
  app.exit(fail || errors.length ? 1 : 0)
})
