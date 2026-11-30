// Interaction QA for the website. Build first: npm run build:site. Usage: electron scripts/qa-site-interact.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, useContentSize: true, webPreferences: { backgroundThrottling: false, partition: 'qa-site-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  const js = (c) => win.webContents.executeJavaScript(c)
  const load = async () => { await win.loadFile(path.join(__dirname, '..', 'website', 'dist', 'index.html')); await wait(2400) }
  const test = async (name, fn) => {
    try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) }
  }
  const html = (k) => js(`document.documentElement.dataset.${k}`)
  const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`)
  const clickText = (scope, text) => js(`[...document.querySelectorAll(${JSON.stringify(scope)})].find(b => b.textContent.trim().startsWith(${JSON.stringify(text)})).click()`)
  const scrollTo = async (id) => { await js(`window.scrollTo(0, document.getElementById('${id}').getBoundingClientRect().top + window.scrollY)`); await wait(700) }
  const panelOpen = (cls) => js(`!!document.querySelector('.bar-host .${cls}')`)

  await load()

  await test('page loads with no console errors', async () => errors.length === 0)
  await test('live bar is rendered with the real dock (7 app tiles)', async () => (await js(`document.querySelectorAll('.bar-host .dock [data-group=pinned] .tb-btn').length`)) === 7)
  await test('bar shows demo weather, CPU/RAM and music', async () => js(`(() => { const t = document.querySelector('.bar-host').innerText; return t.includes('26°C') && /CPU \\d+%/.test(t) && t.includes('Glass Hours') })()`))
  await test('hero: honest primary action points at the repo while no release exists', async () => js(`document.querySelector('.s-btn-primary').href.startsWith('https://github.com/DeghneG/PrismTB')`))
  await test('hero: claims match the facts (no "open source" claim without a license)', async () => !(await js(`document.body.innerText.toLowerCase().includes('open source')`)))
  await test('hint is shown at the top of the page', async () => js(`!!document.querySelector('.s-hint')`))

  await test('rail: Clear switches the live bar style', async () => { await clickText('.s-rail button', 'Clear'); await wait(250); return (await html('style')) === 'clear' })
  await test('rail: Retro switches theme + amber accent', async () => { await clickText('.s-rail button', 'Retro'); await wait(250); return (await html('theme')) === 'retro' && (await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)) === '#ffb454' })
  await test('rail: Islands restores dark islands', async () => { await clickText('.s-rail button', 'Islands'); await wait(250); return (await html('style')) === 'islands' && (await html('theme')) === 'dark' })

  await scrollTo('looks')
  await test('controls: Style Bar shows the translucent strip', async () => { await clickText('#looks .s-seg button', 'Bar'); await wait(250); return (await html('style')) === 'bar' && (await js(`getComputedStyle(document.querySelector('.bar-host .strip')).display`)) === 'block' })
  await test('controls: Theme Light changes the bar theme', async () => { await clickText('#looks .s-seg button', 'Light'); await wait(250); return (await html('theme')) === 'light' })
  await test('controls: accent swatch recolors the page', async () => { await click('#looks .s-swatches button:nth-child(2)'); await wait(250); return (await js(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`)) === '#ff8fb1' })
  await test('controls: opacity slider changes the glass', async () => {
    const before = await js(`getComputedStyle(document.documentElement).getPropertyValue('--glass')`)
    await js(`(() => { const i = document.querySelectorAll('#looks .s-range')[0]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '20'); i.dispatchEvent(new Event('input', { bubbles: true })) })()`); await wait(250)
    return before !== (await js(`getComputedStyle(document.documentElement).getPropertyValue('--glass')`))
  })
  await test('controls: Size Large zooms only the bar, not the page', async () => { await clickText('#looks .s-seg button', 'Large'); await wait(250); return (await js(`document.querySelector('.bar-host').style.zoom`)) === '1.15' && (await js(`document.documentElement.style.zoom`)) === '' })
  await test('controls: Reduce motion On is applied', async () => { await clickText('#looks .s-control:last-of-type .s-seg button', 'On'); await wait(250); return (await html('reduceMotion')) === 'true' })
  await clickText('#looks .s-control:last-of-type .s-seg button', 'Off')
  await clickText('#looks .s-seg button', 'Normal')

  await test('once the visitor drives the bar, scrolling no longer re-skins it', async () => { await clickText('#looks .s-seg button', 'Islands'); await clickText('#looks .s-seg button', 'Dark'); await scrollTo('safe'); return (await html('theme')) === 'dark' })

  await test('Try buttons open the real Start menu / Search / quick settings / calendar', async () => {
    await scrollTo('taskbar')
    await clickText('#taskbar .s-try', 'Open Start'); await wait(500); const a = await panelOpen('launcher.start')
    await clickText('#taskbar .s-try', 'Open Search'); await wait(500); const b = await panelOpen('launcher.search')
    await scrollTo('glance')
    await clickText('#glance .s-try', 'Open quick settings'); await wait(500); const c = await panelOpen('quick')
    await clickText('#glance .s-try', 'Open the calendar'); await wait(500); const d = await panelOpen('calendar')
    return a && b && c && d
  })
  await test('demo Start menu has no power buttons', async () => { await js(`window.dispatchEvent(new CustomEvent('prismtb:panel', { detail: 'start' }))`); await wait(500); return !(await js(`!!document.querySelector('.bar-host .power')`)) })
  await test('clicking outside closes an open bar panel', async () => { await js(`document.querySelector('main').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`); await wait(300); return !(await js(`!!document.querySelector('.bar-host .launcher')`)) })
  await test('demo settings panel shows only the look options', async () => {
    await js(`window.dispatchEvent(new CustomEvent('prismtb:panel', { detail: 'settings' }))`); await wait(500)
    const t = await js(`document.querySelector('.bar-host .settings').innerText`)
    await js(`window.dispatchEvent(new CustomEvent('prismtb:panel', { detail: null }))`)
    return t.includes('Try the looks') && !t.includes('Hide Windows taskbar') && !t.includes('Start with Windows') && !t.includes('Quit')
  })
  await test('clicking a dock app lights its pill', async () => { await js(`document.querySelectorAll('.bar-host [data-group=pinned] .tb-btn')[1].click()`); await wait(250); return js(`document.querySelectorAll('.bar-host .slot.active').length === 1 && document.querySelectorAll('.bar-host [data-group=pinned] .slot')[1].classList.contains('active')`) })
  await test('hint hides after the bar is used', async () => { await js(`window.scrollTo(0, 0)`); await wait(300); await js(`document.querySelector('.bar-host .dock').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`); await wait(300); return !(await js(`!!document.querySelector('.s-hint')`)) })

  await test('FAQ: an item opens and closes', async () => { await scrollTo('faq'); await click('#faq details:nth-child(1) summary'); await wait(200); const open = await js(`document.querySelector('#faq details').open`); await click('#faq details:nth-child(1) summary'); await wait(200); return open && !(await js(`document.querySelector('#faq details').open`)) })
  await test('download: buttons are honest while no release is published', async () => js(`[...document.querySelectorAll('#download .s-btn-off')].length === 2 && !!document.querySelector('#download pre code')`))
  await test('every internal link target exists', async () => js(`[...document.querySelectorAll('a[href^="#"]')].every(a => a.getAttribute('href') === '#' || document.querySelector(a.getAttribute('href')))`))
  await test('limits use neutral markers, not checkmarks', async () => js(`document.querySelectorAll('#safe .s-checks svg path[d^="M5 12.5"]').length === 0 && document.querySelectorAll('#safe .s-checks li').length === 4`))
  await test('monitors diagram shows reserved strip + real tile colours', async () => js(`document.querySelectorAll('.s-screen .s-reserve').length === 2 && document.querySelectorAll('.s-screen .s-minibar i').length === 14`))
  await test('monitors: the caption clears both screens and neither screen covers the other', async () => js(`(() => { const [a, b] = [...document.querySelectorAll('.s-screen')].map(e => e.getBoundingClientRect()); const cap = document.querySelector('.s-monitors figcaption').getBoundingClientRect(); return cap.top >= Math.max(a.bottom, b.bottom) && a.right <= b.left })()`))
  await test('share image tags are present', async () => js(`!!document.querySelector('meta[property="og:image"]') && document.querySelector('meta[name="twitter:card"]').content === 'summary_large_image'`))
  await test('skip link and landmarks exist', async () => js(`!!document.querySelector('.s-skip') && !!document.querySelector('main#main') && !!document.querySelector('header') && !!document.querySelector('footer')`))
  await test('all images/icons are decorative or labelled (no unlabeled buttons)', async () => js(`[...document.querySelectorAll('button')].every(b => (b.textContent || '').trim() || b.getAttribute('aria-label'))`))

  // phone width: no sideways scrolling, bar reduced to the dock
  win.setContentSize(390, 800); await load()
  await test('phone: no horizontal scrolling', async () => js(`document.scrollingElement.scrollWidth <= window.innerWidth + 1`))
  await test('phone: bar is dock-only (no side islands, no system icons)', async () => js(`getComputedStyle(document.querySelector('.bar-host .right')).display === 'none' && getComputedStyle(document.querySelector('.bar-host .left')).display === 'none' && getComputedStyle(document.querySelector('.bar-host .dock > .group')).display === 'none'`))
  await test('phone: the style rail is fully visible above the dock in the first viewport', async () => js(`(() => { const r = [...document.querySelectorAll('.s-rail button')].pop().getBoundingClientRect(); const d = document.querySelector('.bar-host .dock').getBoundingClientRect(); return r.bottom <= d.top - 4 })()`))
  await test('phone: the four looks sit on one row', async () => js(`(() => { const t = [...document.querySelectorAll('.s-rail button')].map(b => Math.round(b.getBoundingClientRect().top)); return Math.max(...t) - Math.min(...t) <= 8 })()`))
  await test('phone: explanatory note is visible', async () => js(`getComputedStyle(document.querySelector('.s-phone-note')).display !== 'none'`))
  win.setContentSize(1024, 760); await load()
  await test('tablet: right island hidden so it cannot overlap the dock', async () => js(`getComputedStyle(document.querySelector('.bar-host .right')).display === 'none'`))
  await test('tablet: no horizontal scrolling', async () => js(`document.scrollingElement.scrollWidth <= window.innerWidth + 1`))

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log('\n' + results.map(([n, r]) => `${r === 'PASS' ? 'PASS' : 'FAIL'}  ${n}${r === 'PASS' ? '' : '  -> ' + r}`).join('\n'))
  console.log(`\n${results.length - fails.length}/${results.length} passed; console errors: ${errors.length}`)
  errors.slice(0, 5).forEach((e) => console.log('  console.error:', e.slice(0, 160)))
  app.exit(fails.length ? 1 : 0)
})
