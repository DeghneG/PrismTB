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
  // an off-screen test window can come out a few pixels wider than asked, so the width check allows a little slack
  const resizeTo = async (w, h) => { for (let i = 0; i < 20; i++) { win.setContentSize(w, h); await wait(250); const [cw] = win.getContentSize(); if (Math.abs(cw - w) <= 20) return } throw new Error('window did not resize to ' + w) }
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
  await test('bar shows demo weather, CPU/RAM and music', async () => { for (let i = 0; i < 60; i++) { if (await js(`document.querySelector('.bar-host').innerText.length > 0`)) break; await wait(150) } return js(`(() => { const t = document.querySelector('.bar-host').innerText; return t.includes('26°C') && /CPU \\d+%/.test(t) && t.includes('Glass Hours') })()`) })
  await test('hero: honest primary action points at the repo while no release exists', async () => js(`document.querySelector('.s-btn-primary').href.startsWith('https://github.com/DeghneG/PrismTB')`))
  await test('hero: claims match the facts (no "open source" claim without a license)', async () => !(await js(`document.body.innerText.toLowerCase().includes('open source')`)))
  await test('hint is shown at the top of the page', async () => { const v = await js(`JSON.stringify({ hint: !!document.querySelector('.s-hint'), y: scrollY, ih: innerHeight })`); console.log('   hint state:', v); return JSON.parse(v).hint })


  // ---- hero: "Try a look" on the live bar ----
  await test('hero: Try a look Clear switches the live bar style', async () => { await clickText('.s-try-looks button', 'Clear'); await wait(250); return (await html('style')) === 'clear' })
  await test('hero: Try a look Islands restores dark islands', async () => { await clickText('.s-try-looks button', 'Islands'); await wait(250); return (await html('style')) === 'islands' && (await html('theme')) === 'dark' })
  await test('hero: Try a look has the three styles and no Retro', async () => (await js(`[...document.querySelectorAll('.s-try-looks button')].map(b => b.textContent).join('|')`)) === 'Islands|Bar|Clear')
  await test('hero: a sample desktop sits behind the headline', async () => js(`document.querySelectorAll('.s-hero-desk .s-fwin').length === 3`))

  // ---- "A real taskbar": the tabbed sample desktop ----
  await scrollTo('taskbar')
  const stageOf = (sel) => js(`(() => { const s = document.querySelector('${sel} .s-stage'); return !!s })()`)
  const inStage = (cls) => js(`!!document.querySelector('#taskbar .s-stage .${cls}')`)
  const tab = async (name) => { await clickText('#taskbar [role=tab]', name); await wait(700) }
  await test('theatre: there are four tabs and the first is selected', async () => (await js(`document.querySelectorAll('#taskbar [role=tab]').length`)) === 4 && (await js(`document.querySelector('#taskbar [role=tab]').getAttribute('aria-selected')`)) === 'true')
  await test('theatre: the sample desktop hosts its own working bar', async () => js(`!!document.querySelector('#taskbar .s-stage .dock') && document.querySelectorAll('#taskbar .s-stage .dock [data-group=pinned] .tb-btn').length === 7`))
  await test('theatre: Hover tab holds a window preview open', async () => { await tab('Hover for a live preview'); return js(`(() => { const p = document.querySelector('#taskbar .s-stage .slot.force-hover .preview'); return !!p && getComputedStyle(p).opacity === '1' })()`) })
  await test('theatre: Pin tab holds the right-click menu open', async () => { await tab('Pin what you like'); return (await inStage('ctx')) && (await js(`document.querySelector('#taskbar .s-stage .ctx').innerText.includes('Unpin from dock')`)) })
  await test('theatre: Start tab shows the real Start menu', async () => { await tab('Its own Start menu'); return inStage('launcher.start') })
  await test('theatre: Search tab shows a worked sum', async () => { await tab('Search that does sums'); return js(`document.querySelector('#taskbar .s-stage .results').innerText.includes('= 84')`) })
  await test('theatre: the stage bar is independent of the page bar (own look, own panels)', async () => {
    await tab('Its own Start menu')
    return js(`!document.querySelector('.bar-host .launcher') && !!document.querySelector('#taskbar .s-stage .launcher')`)
  })
  await test('theatre: tabs sit above the desktop', async () => js(`document.querySelector('#taskbar .s-tabs').getBoundingClientRect().bottom <= document.querySelector('#taskbar .s-stage').getBoundingClientRect().top + 1`))
  await test('theatre: stage keeps the same proportions as a real screen', async () => js(`(() => { const r = document.querySelector('#taskbar .s-stage-box').getBoundingClientRect(); return Math.abs(r.width / r.height - 1280 / 680) < 0.03 })()`))

  // ---- glance ----
  await scrollTo('glance')
  await test('glance: the side islands and both panels are shown together', async () => js(`!!document.querySelector('#glance .s-collage .island.left') && !!document.querySelector('#glance .s-collage .island.right') && !!document.querySelector('#glance .s-collage .quick') && !!document.querySelector('#glance .s-collage .calendar')`))
  await test('glance: the volume slider moves', async () => { await js(`(() => { const i = document.querySelector('#glance .quick input[type=range]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '25'); i.dispatchEvent(new Event('input', { bubbles: true })) })()`); await wait(200); return (await js(`document.querySelector('#glance .quick .qv').innerText`)).includes('25') })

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

  await test('looks: the controls restyle the sample desktop bar too (not just the page bar)', async () => { await clickText('#looks .s-seg button', 'Clear'); await wait(250); return js(`getComputedStyle(document.querySelector('#looks .s-stage .dock')).backgroundImage === 'none'`) })
  await test('looks: the stage bar and the main bar wear the same look', async () => (await html('style')) === 'clear')
  await clickText('#looks .s-seg button', 'Islands')

  await test('once the visitor drives the bar, scrolling no longer re-skins it', async () => { await clickText('#looks .s-seg button', 'Islands'); await clickText('#looks .s-seg button', 'Dark'); await scrollTo('safe'); return (await html('theme')) === 'dark' })

  await test('main bar: Start, Search, quick settings and the calendar all open from the real bar', async () => {
    const open = async (label, sel) => { await js(`document.querySelector('.bar-host [aria-label="${label}"]').click()`); await wait(500); const ok = await js(`!!document.querySelector('.bar-host ${sel}')`); await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(250); return ok }
    return (await open('Start', '.launcher.start')) && (await open('Search', '.launcher.search')) && (await open('Network, volume and battery', '.quick')) && (await open('Date and time', '.calendar'))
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

  await test('FAQ: the first answer is open, and an item opens and closes', async () => { await scrollTo('faq'); const first = () => js(`document.querySelector('#faq .faq-item button').getAttribute('aria-expanded')`); if ((await first()) !== 'true') return false; await click('#faq .faq-item button'); await wait(300); const shut = (await first()) === 'false'; await click('#faq .faq-item button'); await wait(300); return shut && (await first()) === 'true' })
  await test('FAQ: searching filters the questions, and an empty search says so', async () => { await js(`(() => { const i = document.querySelector('#faq input[type=search]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'monitor'); i.dispatchEvent(new Event('input', { bubbles: true })) })(); undefined`); await wait(300); const n = await js(`document.querySelectorAll('#faq .faq-item').length`); await js(`(() => { const i = document.querySelector('#faq input[type=search]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'zzzzqq'); i.dispatchEvent(new Event('input', { bubbles: true })) })(); undefined`); await wait(300); const none = await js(`!!document.querySelector('#faq .faq-empty') && document.querySelectorAll('#faq .faq-item').length === 0`); return n >= 2 && n < 12 && none })
  await test('FAQ: a topic pill narrows the list', async () => { await click('#faq .faq-empty button'); await wait(300); await js(`[...document.querySelectorAll('#faq .faq-cats button')].find((b) => b.textContent === 'Monitors').click(); undefined`); await wait(300); return (await js(`document.querySelectorAll('#faq .faq-item').length`)) === 2 })
  await test('download: the release is published, so both buttons are real links to its files', async () => js(`(() => { const base = 'https://github.com/DeghneG/PrismTB/releases/download/v0.3.2/'; const s = document.querySelector('#download a[href="' + base + 'PrismTB-Setup-0.3.2.exe"]'), p = document.querySelector('#download a[href="' + base + 'PrismTB-0.3.2-portable.exe"]'); return !!s && !!p && document.querySelectorAll('#download .s-btn-off').length === 0 && !!document.querySelector('#download pre code') })()`))
  await test('every internal link target exists', async () => js(`[...document.querySelectorAll('a[href^="#"]')].every(a => a.getAttribute('href') === '#' || document.querySelector(a.getAttribute('href')))`))
  await test('limits use neutral markers, not checkmarks', async () => js(`document.querySelectorAll('#safe .s-checks svg path[d^="M5 12.5"]').length === 0 && document.querySelectorAll('#safe .s-checks li').length === 4`))
  await scrollTo('monitors')
  await test('monitors: two sample screens, each with its own bar and a reserved-strip line', async () => js(`document.querySelectorAll('#monitors .s-stage').length === 2 && document.querySelectorAll('#monitors .s-stage .dock').length === 2 && document.querySelectorAll('#monitors .s-reserve-line').length === 2`))
  await test('monitors: the caption clears both screens and the screens do not overlap', async () => js(`(() => { const [a, b] = [...document.querySelectorAll('#monitors .s-stage')].map(e => e.getBoundingClientRect()); const cap = document.querySelector('#monitors .s-caption').getBoundingClientRect(); return cap.top >= Math.max(a.bottom, b.bottom) && a.right <= b.left })()`))
  await test('monitors: both screens wear the Clear look with the green accent the section asks for', async () => js(`[...document.querySelectorAll('#monitors .bar-scope')].every(s => s.dataset.style === 'clear' && getComputedStyle(s).getPropertyValue('--accent').trim() === '#9be564')`))

  // ---- safe ----
  await scrollTo('safe')
  await test('safe: the undo story is four ordered steps', async () => js(`document.querySelectorAll('#safe .s-flow li').length === 4 && [...document.querySelectorAll('#safe .s-flow h3')].map(h => h.textContent).join('|') === 'You switch it on|PrismTB takes over|You quit|Or it crashes'`))

  await test('share image tags are present', async () => js(`!!document.querySelector('meta[property="og:image"]') && document.querySelector('meta[name="twitter:card"]').content === 'summary_large_image'`))
  await test('skip link and landmarks exist', async () => js(`!!document.querySelector('.s-skip') && !!document.querySelector('main#main') && !!document.querySelector('header') && !!document.querySelector('footer')`))
  await test('all images/icons are decorative or labelled (no unlabeled buttons)', async () => js(`[...document.querySelectorAll('button')].every(b => (b.textContent || '').trim() || b.getAttribute('aria-label'))`))

  // phone width: no sideways scrolling, bar reduced to the dock
  await resizeTo(390, 800); await load()
  await test('phone: no horizontal scrolling', async () => js(`document.scrollingElement.scrollWidth <= window.innerWidth + 1`))
  await test('phone: bar is dock-only (no side islands, no system icons)', async () => js(`getComputedStyle(document.querySelector('.bar-host .right')).display === 'none' && getComputedStyle(document.querySelector('.bar-host .left')).display === 'none' && getComputedStyle(document.querySelector('.bar-host .dock > .group')).display === 'none'`))
  await test('phone: the Try a look buttons sit fully above the dock in the first viewport', async () => js(`(() => { const r = document.querySelector('.s-try-looks').getBoundingClientRect(); const d = document.querySelector('.bar-host .dock').getBoundingClientRect(); return r.bottom <= d.top - 4 })()`))
  await test('phone: the sample desktop behind the hero is hidden', async () => js(`getComputedStyle(document.querySelector('.s-hero-desk')).display === 'none'`))
  await test('phone: explanatory note is visible', async () => js(`getComputedStyle(document.querySelector('.s-phone-note')).display !== 'none'`))
  await resizeTo(1024, 760); await load()
  await test('tablet: right island hidden so it cannot overlap the dock', async () => js(`getComputedStyle(document.querySelector('.bar-host .right')).display === 'none'`))
  await test('tablet: no horizontal scrolling', async () => js(`document.scrollingElement.scrollWidth <= window.innerWidth + 1`))

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log('\n' + results.map(([n, r]) => `${r === 'PASS' ? 'PASS' : 'FAIL'}  ${n}${r === 'PASS' ? '' : '  -> ' + r}`).join('\n'))
  console.log(`\n${results.length - fails.length}/${results.length} passed; console errors: ${errors.length}`)
  errors.slice(0, 5).forEach((e) => console.log('  console.error:', e.slice(0, 160)))
  app.exit(fails.length ? 1 : 0)
})
