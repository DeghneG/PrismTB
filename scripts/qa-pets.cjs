// QA for the pets. Pure parts (choosing, naming, the snow trail) run in plain Node; the behaviours run in the real bar page,
// one forced behaviour at a time, and are checked by where the pet actually is on the bar.
// Usage: electron scripts/qa-pets.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const { choose } = await import('../src/pets/engine.js')
  const { PETS, cleanName, petNameOf, findPet } = await import('../src/pets/data.js')
  const { trailOpacity, BRAINS, TRAIL_GONE } = await import('../src/pets/brains.js')
  const t = (n, f) => { try { results.push([n, f() === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([n, 'FAIL ' + String(e.message).slice(0, 90)]) } }

  // ---- pure ----
  t('every pet has a behaviour and a unique id', () => PETS.length === 9 && new Set(PETS.map((p) => p.id)).size === 9 && PETS.every((p) => typeof BRAINS[p.id] === 'function'))
  t('choose never repeats the last action, and follows the weights', () => {
    const tab = [['a', 1], ['b', 1], ['c', 8]]
    for (let i = 0; i < 300; i++) if (choose(tab, 'c') === 'c') return false
    const n = { a: 0, b: 0, c: 0 }; for (let i = 0; i < 4000; i++) n[choose(tab, null)]++
    return n.c > n.a * 4 && n.c > n.b * 4
  })
  t('choose with one option left still answers', () => choose([['x', 1]], 'x') === 'x')
  t('choose honours the test seam only when it names something', () => { globalThis.__petPick = (names) => (names.includes('b') ? 'b' : null); const r = choose([['a', 1], ['b', 1]], null) === 'b' && choose([['a', 1]], null) === 'a'; delete globalThis.__petPick; return r })
  t('names: trimmed, control characters removed, 16 characters at most', () => cleanName('  Rex\n\t  the   Great ') === 'Rex the Great' && cleanName('x'.repeat(40)).length === 16 && cleanName(null) === '')
  t('names: an empty name falls back to the pet\'s own', () => petNameOf({ prism: '   ' }, 'prism') === 'Prisma' && petNameOf({ bully: 'Max' }, 'bully') === 'Max' && petNameOf({}, 'bully') === 'Rocky' && petNameOf(null, 'snowman') === 'Frosty')
  t('findPet: unknown ids give nothing', () => findPet('dragon') === null && findPet('prism').id === 'prism')
  t('snow trail: white near the snowman, gone far away, smooth in between', () => trailOpacity(0) === 1 && trailOpacity(50) === 1 && trailOpacity(TRAIL_GONE) === 0 && trailOpacity(500) === 0 && trailOpacity(95) > 0.4 && trailOpacity(95) < 0.6)

  // ---- in the page ----
  const win = new BrowserWindow({ width: 1440, height: 810, show: true, x: 0, y: 0, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qa-pets-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c)
  await wait(2500)
  await js(`
    window.$ = (s) => document.querySelector(s)
    window.byLabel = (l) => document.querySelector('[aria-label="' + l + '"]')
    window.click = (el) => { if (!el) throw new Error('missing element'); el.click() }
    window.esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    window.setInput = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
    window.calls = () => JSON.parse(window.__qa.calls())
    window.__petPick = (names) => (window.__force && names.includes(window.__force) ? window.__force : null)
    window.ps = () => { const e = document.querySelector('.pet'); if (!e) return null; const r = e.getBoundingClientRect(); const m = getComputedStyle(e.querySelector('.pet-tilt')).transform; return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, flipped: m !== 'none' && /matrix\\(-1/.test(m), op: +getComputedStyle(e).opacity } }
    window.geo = () => { const isl = [...document.querySelectorAll('.island')].map((e) => e.getBoundingClientRect()); const d = document.querySelector('.dock').getBoundingClientRect(); return { roof: Math.min(...isl.map((r) => r.top)), dock: { l: d.left, t: d.top, r: d.right, b: d.bottom }, slots: [...document.querySelectorAll('.dock .slot')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }) } }
    undefined`)
  await js(`__qa.emit('windows', { windows: [{ id: 11, title: 'Docs', name: 'File Explorer', exe: 'C:\\\\Windows\\\\explorer.exe' }, { id: 12, title: 'Tab', name: 'Chrome', exe: 'C:\\\\chrome.exe' }, { id: 13, title: 'App.jsx', name: 'Code', exe: 'C:\\\\Code.exe' }], activeId: 13 })`)
  await wait(600)

  const openPets = async () => { await js(`esc()`); await wait(200); if (!(await js(`!!$('.pets')`))) { await js(`click(byLabel('Pets'))`); await wait(400) } }
  const choosePet = async (label) => { await openPets(); await js(`click(byLabel('${label}'))`); await wait(350); await js(`esc()`); await wait(150) }
  // restart a pet with one behaviour forced
  const start = async (label, force) => { await choosePet('No pet'); await js(`window.__force = ${JSON.stringify(force || null)}`); await choosePet(label); await wait(400) }
  const watch = async (ms, every = 150) => { const out = []; const end = Date.now() + ms; while (Date.now() < end) { out.push(await js(`ps()`)); await wait(every) } return out.filter(Boolean) }
  const finite = (s) => s.every((p) => [p.l, p.t, p.r, p.b].every(Number.isFinite))
  const inside = (s) => s.every((p) => p.l >= -1 && p.r <= 1441 && p.t >= -1 && p.b <= 811)
  const span = (s, k) => Math.max(...s.map((p) => p[k])) - Math.min(...s.map((p) => p[k]))
  const T = async (n, f) => { try { results.push([n, (await f()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([n, 'FAIL ' + String(e.message || e).slice(0, 90)]) } }

  const inBar = (s, g) => s.every((p) => p.l >= g.dock.l - 2 && p.r <= g.dock.r + 2 && p.t >= g.dock.t - 3 && p.b <= g.dock.b + 1) // inside the dock island, not on top of it
  await T('the prism is the default pet, and it lives inside the bar', async () => { await wait(500); const p = await js(`ps()`), g = await js(`geo()`); return !!p && inBar([p], g) && (await js(`!!$('.pet-prism')`)) })
  await T('Pets button opens the picker with all nine pets and "No pet"', async () => { await openPets(); const n = await js(`document.querySelectorAll('.pet-grid [role=radio]').length`); const on = await js(`document.querySelector('.pet-opt.on')?.getAttribute('aria-label')`); return n === 10 && on === 'Prism' })
  await T('picking a pet puts it on the bar and saves the choice', async () => { await js(`__qa.clear()`); await choosePet('American bully'); return !!(await js(`!!$('.pet-bully')`)) && !(await js(`!!$('.pet-prism')`)) && (await js(`calls().some(c => c[0] === 'setSettings' && c[1].pet === 'bully')`)) })
  await T('naming: the name box saves a cleaned name', async () => {
    await openPets(); await js(`setInput($('.pet-namebox input'), '  Tank  ')`); await wait(700)
    const saved = await js(`calls().some(c => c[0] === 'setSettings' && c[1].petNames && c[1].petNames.bully === 'Tank')`)
    return saved && (await js(`$('.pet').dataset.name`)) === 'Tank'
  })
  await T('pets cannot be clicked: the mouse goes straight through them', async () => { await choosePet('American bully'); return (await js(`getComputedStyle($('.pet')).pointerEvents === 'none' && getComputedStyle($('.pet-layer')).pointerEvents === 'none' && $('.pet').getAttribute('aria-hidden') === 'true' && !$('.pet').onclick && $('.pet').tabIndex === -1`)) })
  await T('"No pet" takes the pet off the bar', async () => { await choosePet('No pet'); return !(await js(`!!$('.pet')`)) })

  // ---- behaviours ----
  await T('prism: rolls along the floor of the bar, never leaves it, and lands clean', async () => {
    await start('Prism', 'roll'); const s = await watch(5000)
    const g = await js(`geo()`)
    await js(`window.__force = 'rest'`); await wait(2500)
    const clean = await js(`!$('.pet .p-body').getAttribute('transform') && !$('.pet .p-face').getAttribute('transform')`)
    return finite(s) && inBar(s, g) && span(s, 'l') >= 30 && clean
  })
  await T('bully: runs a long way fast', async () => { await start('American bully', 'run'); const s = await watch(2500, 120); return finite(s) && inBar(s, await js(`geo()`)) && span(s, 'l') >= 150 })
  await T('bully: trots', async () => { await start('American bully', 'trot'); const s = await watch(3500); return finite(s) && inBar(s, await js(`geo()`)) && span(s, 'l') >= 60 })
  await T('bully: scratches (a hind leg lifts and wiggles), then stays put', async () => {
    await start('American bully', 'scratch')
    let lifted = 0, x0 = (await js(`ps()`)).l
    for (let i = 0; i < 20; i++) { if (await js(`!!$('.pet .p-leg:nth-of-type(1)') && [...document.querySelectorAll('.pet .p-leg')][1].getAttribute('transform')`)) lifted++; await wait(100) }
    const x1 = (await js(`ps()`)).l
    return lifted >= 5 && Math.abs(x1 - x0) < 3
  })
  await T('bully: sleeps (eyes shut, legs folded, z\'s float) and stays put', async () => {
    await start('American bully', 'sleep'); const x0 = (await js(`ps()`)).l; await wait(2800)
    const st = await js(`({ closed: +getComputedStyle($('.pet .p-eyeclosed')).opacity, open: +getComputedStyle($('.pet .p-eyeopen')).opacity, z: Math.max(...[...document.querySelectorAll('.pet .p-z')].map((z) => +getComputedStyle(z).opacity)) })`)
    return st.closed > 0.9 && st.open < 0.1 && st.z > 0.05 && Math.abs((await js(`ps()`)).l - x0) < 3
  })
  for (const [label, tone] of [['White ghost', 'white'], ['Black ghost', 'black']]) {
    await T(`${tone} ghost: floats inside the dock, see-through, drifting and fading in and out`, async () => {
      await start(label, 'phase'); const g = await js(`geo()`); const s2 = await watch(4000)
      await js(`window.__force = 'drift'`); await wait(1800); const s = await watch(4500)
      const all = s.concat(s2)
      return finite(all) && inBar(all, g) && span(s, 'l') >= 20 && s.every((p) => p.op > 0.5 && p.op < 0.8) && Math.min(...s2.map((p) => p.op)) < 0.3
    })
  }
  await T('camo: stands guard without wandering, inside the bar', async () => { await start('Camo soldier', 'guard'); const s = await watch(3500); return finite(s) && span(s, 'l') < 3 && span(s, 't') < 3 && inBar(s, await js(`geo()`)) })
  await T('camo: crawls flat on its belly', async () => {
    await start('Camo soldier', 'crawl'); let flat = 0; const s = []
    for (let i = 0; i < 30; i++) { s.push(await js(`ps()`)); if (await js(`!!$('.pet .p-body')?.getAttribute('transform')`)) flat++; await wait(150) }
    return finite(s) && inside(s) && flat >= 8 && span(s, 'l') >= 8
  })
  await T('camo: goes to the edge of an icon and tries to climb it, without leaving the bar', async () => {
    await start('Camo soldier', 'climb'); const g = await js(`geo()`); const s = []; let atWall = 0, climbing = 0
    for (let i = 0; i < 50; i++) { const p = await js(`ps()`); s.push(p); if (g.slots.some((q) => Math.abs(p.r - q.l) < 14)) atWall++; if (await js(`!![...document.querySelectorAll('.pet .p-arm')].some((a) => a.getAttribute('transform'))`)) climbing++; await wait(150) }
    return finite(s) && inBar(s, g) && atWall >= 8 && climbing >= 4
  })
  for (const [label, force] of [['8-bit invader', 'climb']]) {
    await T(`${label}: climbs an icon from the dock floor up to its top`, async () => {
      await start(label, force); const g = await js(`geo()`); const s = await watch(9000)
      const top = Math.min(...g.slots.map((q) => q.t))
      return finite(s) && inside(s) && s.some((p) => p.b <= top + 6 && p.b >= top - 2) && s.some((p) => p.b >= g.dock.b - 5) // reached an icon top; was on the floor first
    })
  }
  await T('8-bit: walks the roof, swapping its leg frames', async () => {
    await start('8-bit invader', 'walk'); const frames = new Set(); const s = []
    for (let i = 0; i < 30; i++) { s.push(await js(`ps()`)); frames.add(await js(`getComputedStyle($('.pet .p-f2')).opacity`)); await wait(110) }
    return finite(s) && inside(s) && span(s, 'l') >= 60 && frames.size >= 2
  })
  await T('8-bit: hangs upside down from the dock\'s top edge and walks along it', async () => {
    await start('8-bit invader', 'hang'); const g = await js(`geo()`); const s = await watch(3200, 100)
    const up = s.filter((p) => p.flipped)
    return up.length >= 5 && up.every((p) => p.t >= g.dock.t && p.t <= g.dock.t + 6) && finite(s) && inside(s)
  })
  await T('8-bit: drops back down after hanging', async () => { await js(`window.__force = 'dockwalk'`); await wait(9000); const p = await js(`ps()`), g = await js(`geo()`); return !p.flipped && p.t > g.dock.t + 3 })
  await T('snowman: walks inside the bar leaving a snow trail; flakes fall; old trail disappears far behind him', async () => {
    await start('Snowman', 'walk'); let flakes = 0, maxMarks = 0, bad = 0, moved = []
    for (let i = 0; i < 70; i++) {
      const st = await js(`(() => { const p = ps(); const m = [...document.querySelectorAll('.pet-trail')].map((e) => e.getBoundingClientRect().left); return { p, m, f: document.querySelectorAll('.pet-flake').length } })()`)
      if (!st.p) continue
      moved.push(st.p); flakes = Math.max(flakes, st.f); maxMarks = Math.max(maxMarks, st.m.length)
      const mid = (st.p.l + st.p.r) / 2
      bad += st.m.filter((x) => Math.abs(x + 5 - mid) > TRAIL_GONE + 20).length // a mark far from him that is still there
      await wait(150)
    }
    return flakes >= 1 && maxMarks >= 4 && bad === 0 && span(moved, 'l') >= 60
  })
  await T('snowman: switching pets leaves no snow behind', async () => { await choosePet('Prism'); await wait(300); return (await js(`document.querySelectorAll('.pet-trail, .pet-flake').length`)) === 0 })
  await T('poro: bounces along inside the bar', async () => { await start('Poro', 'bounce'); const s = await watch(4500); return finite(s) && inBar(s, await js(`geo()`)) && span(s, 'l') >= 40 })
  await T('poro: wiggles, snacks and looks curious without leaving the bar', async () => { let ok = true; for (const f of ['wiggle', 'snack', 'curious']) { await start('Poro', f); const s = await watch(2500); ok = ok && finite(s) && inBar(s, await js(`geo()`)) } return ok })
  await T('every pet shows its name above it, and the name cannot be clicked', async () => { await start('American bully', 'rest'); const r = await js(`(() => { const n = document.querySelector('.pet .pet-name'); const p = document.querySelector('.pet'); if (!n) return null; const a = n.getBoundingClientRect(), b = p.getBoundingClientRect(); return { text: n.textContent, above: a.bottom <= b.top + 14, none: getComputedStyle(n).pointerEvents === 'none' } })()`); return !!r && r.text.length > 0 && r.above && r.none })
  await T('robot: patrols inside the bar', async () => { await start('Neon robot', 'patrol'); const s = await watch(3500); return finite(s) && inBar(s, await js(`geo()`)) && span(s, 'l') >= 60 })
  await T('every pet stays on screen over a long random run', async () => {
    for (const p of PETS) {
      await choosePet('No pet'); await js(`window.__force = null`); await choosePet(p.label)
      const s = await watch(2500, 250)
      if (!finite(s) || !inside(s) || !s.length) return false
      if (!p.free && !inBar(s, await js(`geo()`))) return false // only the 8-bit invader may leave the bar
    }
  })
  await T('reduced motion: the pet stays where it is, and moves again when switched off', async () => {
    await start('Neon robot', 'patrol')
    const row = (v) => js(`click([...document.querySelectorAll('.settings .row')].find((r) => r.textContent.startsWith('Reduce motion')).querySelectorAll('button')[${v}])`)
    await js(`esc()`); await wait(200); await js(`click(byLabel('Prism settings'))`); await wait(450); await row(0) // On (the buttons are On / Off)
    await wait(600); await js(`esc()`); await wait(300)
    const still = await watch(2500); const stayed = span(still, 'l') < 3
    await js(`click(byLabel('Prism settings'))`); await wait(450); await row(1); await wait(500); await js(`esc()`); await wait(300)
    const moving = await watch(3500)
    return stayed && span(moving, 'l') >= 30
  })
  await T('no console errors from the pets', async () => errors.length === 0)

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log('\n' + results.map(([n, r]) => `${r === 'PASS' ? 'PASS' : 'FAIL'}  ${n}${r === 'PASS' ? '' : '  -> ' + r}`).join('\n'))
  console.log(`\n${results.length - fails.length}/${results.length} passed; console errors: ${errors.length}`)
  errors.slice(0, 5).forEach((e) => console.log('  console.error:', e.slice(0, 200)))
  app.exit(fails.length ? 1 : 0)
})
