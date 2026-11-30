import { useCallback, useEffect, useRef, useState } from 'react'
import App from '@app/App.jsx'
import '@app/bar.css'
import './site.css'
import { SITE, releaseUrl, latestUrl } from './site.config.js'
import { Arrow, Dash, Down, Github, PrismMark, Windows } from './icons.jsx'

// The look the demo bar starts with, and what each part of the page asks the bar to wear while it is in view.
const BASE_LOOK = {
  theme: 'dark', accent: '#7cc4ff', style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false,
  showWeather: true, showSystem: true, showMusic: true, city: 'Manila', cityLat: null, cityLon: null, pins: null,
}
const ACCENTS = ['#7cc4ff', '#ff8fb1', '#9be564', '#ffb454']
// The app's own tile colours, for the monitors diagram.
const TILES = ['linear-gradient(160deg,#fde68a,#f59e0b)', 'linear-gradient(160deg,#5eead4,#0284c7)', 'linear-gradient(160deg,#7aa2ff,#2a3fd6)', 'linear-gradient(160deg,#d8b4fe,#7c3aed)', 'linear-gradient(160deg,#52525b,#18181b)', 'linear-gradient(160deg,#86efac,#16a34a)', 'linear-gradient(160deg,#cbd5e1,#475569)']
const STYLES = [
  ['islands', 'Islands', 'Floating glass, the default look.'],
  ['bar', 'Bar', 'One continuous translucent strip.'],
  ['clear', 'Clear', 'No glass. Just icons on your wallpaper.'],
]

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Sample numbers so the bar looks alive. None of this is real data and the footer says so.
function useDemoData() {
  const [stats, setStats] = useState({ cpu: 18, ram: 43 })
  useEffect(() => {
    if (prefersReducedMotion()) return
    const t = setInterval(() => setStats((s) => ({
      cpu: Math.max(8, Math.min(46, Math.round(s.cpu + (Math.random() - 0.5) * 12))),
      ram: Math.max(40, Math.min(48, Math.round(s.ram + (Math.random() - 0.5) * 2))),
    })), 1800)
    return () => clearInterval(t)
  }, [])
  return {
    stats,
    np: { title: 'Glass Hours', artist: 'Sample artist', status: 'Playing' },
    weather: { temp: 26, text: 'Clear', city: 'Manila' },
  }
}

const openPanel = (name) => window.dispatchEvent(new CustomEvent('prismtb:panel', { detail: name }))

function Choice({ label, value, options, onChange }) {
  return (
    <div className="s-control" role="radiogroup" aria-label={label}>
      <span className="s-control-label">{label}</span>
      <div className="s-seg">
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  )
}

function Range({ label, value, min, max, unit, onChange }) {
  return (
    <label className="s-control">
      <span className="s-control-label">{label}</span>
      <input className="s-range" type="range" min={min} max={max} value={value} style={{ '--pct': ((value - min) / (max - min)) * 100 + '%' }} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="s-range-val">{value}{unit}</span>
    </label>
  )
}

function Try({ children, panel }) {
  return (
    <button type="button" className="s-try" data-keep-panel onClick={() => openPanel(panel)}>
      {children}<Arrow />
    </button>
  )
}

export default function Site() {
  const [look, setLook] = useState(BASE_LOOK)
  const touched = useRef(false) // once the visitor drives the bar, the page stops re-skinning it on scroll
  const [hint, setHint] = useState(true)
  const demo = useDemoData()

  // The visitor's own changes (from the page controls or the bar's own settings panel).
  const change = useCallback((patch) => {
    touched.current = true
    setLook((l) => ({ ...l, ...patch }))
  }, [])

  // While a section is in view it asks the bar to wear a look that fits what it is saying.
  useEffect(() => {
    if (prefersReducedMotion()) return
    const els = [...document.querySelectorAll('[data-look]')]
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !touched.current) {
          try { setLook((l) => ({ ...l, ...JSON.parse(e.target.dataset.look) })) } catch {}
        }
      }
    }, { rootMargin: '-45% 0px -50% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  // The hint above the bar shows only at the top of the page, and goes away for good once the visitor uses the bar.
  const [atTop, setAtTop] = useState(true)
  useEffect(() => {
    const used = (e) => { if (e.target.closest('.bar-host .island, .bar-host .panel')) setHint(false) }
    document.addEventListener('mousedown', used)
    const onScroll = () => setAtTop(window.scrollY < window.innerHeight * 0.45)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { document.removeEventListener('mousedown', used); window.removeEventListener('scroll', onScroll) }
  }, [])

  const pickRail = (key) => {
    if (key === 'retro') change({ theme: 'retro', accent: '#ffb454', style: 'islands' })
    else change({ theme: 'dark', accent: BASE_LOOK.accent, style: key })
  }
  const railActive = look.theme === 'retro' ? 'retro' : look.style

  const published = SITE.releasePublished

  return (
    <div className="site">
      <a className="s-skip" href="#main">Skip to content</a>
      <div className="s-wallpaper" aria-hidden="true" />

      <header className="s-nav">
        <a className="s-brand" href="#top" aria-label="PrismTB, back to top"><PrismMark />PrismTB</a>
        <nav aria-label="Page">
          <a href="#taskbar">What it does</a>
          <a href="#looks">Make it yours</a>
          <a href="#safe">Safe to try</a>
          <a href="#faq">FAQ</a>
          <a className="s-nav-gh" href={SITE.repo}><Github />GitHub</a>
        </nav>
      </header>

      <main id="main">
        {/* ---------- hero ---------- */}
        <section id="top" className="s-hero" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-hero-copy">
            <h1>Your taskbar, now <em>floating glass.</em></h1>
            <p className="s-lead">
              PrismTB replaces the flat Windows taskbar with glass islands: your real apps, your real tray, and a bar on every monitor.
              The one at the bottom of this page is live. Click it.
            </p>
            <div className="s-cta">
              <a className="s-btn s-btn-primary" href={latestUrl}>{published ? <Windows /> : <Github />}{published ? 'Download for Windows' : 'Get it on GitHub'}</a>
              {published
                ? <a className="s-btn s-btn-ghost" href={SITE.repo}><Github />View on GitHub</a>
                : <a className="s-btn s-btn-ghost" href="#taskbar">See what it does<Down /></a>}
            </div>
            <p className="s-fine">
              {published
                ? `Free · source on GitHub · Windows 10 tested · v${SITE.version} · Unsigned, so SmartScreen asks once`
                : 'Free · source on GitHub · Windows 10 tested · The first release is on its way'}
            </p>
            <p className="s-phone-note">PrismTB is a Windows desktop app. On a small screen you are seeing a preview of its dock.</p>
          </div>

          <div className="s-rail" role="radiogroup" aria-label="Preview a look on the live bar">
            {[...STYLES, ['retro', 'Retro', 'Warm brown glass and an amber accent.']].map(([key, name, blurb]) => (
              <button key={key} type="button" role="radio" aria-checked={railActive === key} className={railActive === key ? 'on' : ''} onClick={() => pickRail(key)}>
                <span className="s-rail-name">{name}</span>
                <span className="s-rail-blurb">{blurb}</span>
              </button>
            ))}
          </div>
        </section>

        {/* ---------- a real taskbar ---------- */}
        <section id="taskbar" className="s-section" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-two">
            <div className="s-head">
              <h2>A real taskbar, not a skin.</h2>
              <p>It shows the windows you actually have open, and it behaves like part of Windows. Try each of these on the bar below.</p>
            </div>
            <ul className="s-rows">
              <li>
                <div><h3>Hover for a live preview</h3><p>Rest on an app that is running and you see a thumbnail of each of its windows.</p></div>
              </li>
              <li>
                <div><h3>Pin what you like</h3><p>Right-click an icon to pin, unpin or move it. Right-click any app in the Start menu to pin it too.</p></div>
              </li>
              <li>
                <div><h3>Its own Start menu</h3><p>Your installed apps with their real icons, a suggested row, and power actions.</p></div>
                <Try panel="start">Open Start</Try>
              </li>
              <li>
                <div><h3>Search that does sums</h3><p>Find an app, work out <b>12*(3+4)</b>, or search the web, from one box.</p></div>
                <Try panel="search">Open Search</Try>
              </li>
            </ul>
          </div>
        </section>

        {/* ---------- glance ---------- */}
        <section id="glance" className="s-section" data-look='{"style":"bar","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-two">
            <div className="s-head">
              <h2>Everything at a glance.</h2>
              <p>The side islands keep the small things in sight, so you stop opening apps just to check.</p>
            </div>
            <ul className="s-rows">
              <li><div><h3>Weather, CPU and RAM, now playing</h3><p>Weather for the city you choose, live processor and memory rings, and the track playing through Windows.</p></div></li>
              <li>
                <div><h3>Volume and network, for real</h3><p>The slider sets your actual Windows volume. The icon shows whether you are on Wi-Fi or Ethernet.</p></div>
                <Try panel="quick">Open quick settings</Try>
              </li>
              <li>
                <div><h3>The hidden-icons ^ button</h3><p>It opens Windows' own flyout, so every icon keeps its real clicks and menus.</p></div>
              </li>
              <li>
                <div><h3>Calendar and notifications</h3><p>A month view from the clock. The bell opens the Windows notification centre.</p></div>
                <Try panel="calendar">Open the calendar</Try>
              </li>
            </ul>
          </div>
        </section>

        {/* ---------- make it yours ---------- */}
        <section id="looks" className="s-section s-looks">
          <div className="s-two">
            <div className="s-head">
              <h2>Make it yours.</h2>
              <p>Three styles, three themes, four accents, and sliders for the glass. Everything here changes the live bar right now, and it all lives in PrismTB's settings panel too.</p>
            </div>
            <div className="s-controls">
              <Choice label="Style" value={look.style} options={STYLES.map(([k, n]) => [k, n])} onChange={(v) => change({ style: v })} />
              <Choice
                label="Theme" value={look.theme}
                options={[['dark', 'Dark'], ['light', 'Light'], ['retro', 'Retro']]}
                onChange={(v) => change(v === 'retro' ? { theme: v, accent: '#ffb454' } : { theme: v })}
              />
              <div className="s-control">
                <span className="s-control-label">Accent</span>
                <div className="s-swatches">
                  {ACCENTS.map((c) => (
                    <button key={c} type="button" aria-label={`Accent ${c}`} aria-pressed={look.accent === c} className={look.accent === c ? 'on' : ''} style={{ background: c }} onClick={() => change({ accent: c })} />
                  ))}
                </div>
              </div>
              <Range label="Glass opacity" value={look.opacity} min={0} max={100} unit="%" onChange={(v) => change({ opacity: v })} />
              <Range label="Glass blur" value={look.blur} min={0} max={60} unit="px" onChange={(v) => change({ blur: v })} />
              <Choice label="Size" value={look.uiScale} options={[[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large']]} onChange={(v) => change({ uiScale: v })} />
              <Choice label="Reduce motion" value={look.reduceMotion} options={[[false, 'Off'], [true, 'On']]} onChange={(v) => change({ reduceMotion: v })} />
            </div>
          </div>
        </section>

        {/* ---------- every monitor ---------- */}
        <section id="monitors" className="s-section" data-look='{"style":"clear","theme":"dark","accent":"#9be564"}'>
          <div className="s-two">
            <div className="s-head">
              <h2>Every monitor gets a bar.</h2>
              <p>PrismTB draws a bar on each screen and reserves its own strip, so maximized windows stop above it instead of sliding underneath.</p>
              <p>Prefer one? Set <b>Show bar on</b> to Main only and your other monitors keep their normal taskbar. Plugging a monitor in or out is handled for you.</p>
            </div>
            <figure className="s-monitors" aria-label="Two monitors, each with a PrismTB bar and a reserved strip">
              <div className="s-screens">
              {['a', 'b'].map((k) => (
                <div key={k} className={`s-screen s-screen-${k}`}>
                  <span className="s-win" />
                  <span className="s-reserve" />
                  <span className="s-minibar">{TILES.map((bg) => <i key={bg} style={{ background: bg }} />)}</span>
                </div>
              ))}
              </div>
              <figcaption>The dashed line is each bar's reserved strip: maximized windows stop above it. Each extra bar costs roughly 25 MB of memory.</figcaption>
            </figure>
          </div>
        </section>

        {/* ---------- safe ---------- */}
        <section id="safe" className="s-section" data-look='{"style":"islands","theme":"retro","accent":"#ffb454"}'>
          <div className="s-two">
            <div className="s-head">
              <h2>Safe to try. Easy to undo.</h2>
              <p>Replacing part of Windows should never cost you your taskbar. Here is exactly what PrismTB does, and what it doesn't.</p>
            </div>
            <dl className="s-defs">
              <div><dt>Nothing is hidden unless you ask.</dt><dd>Hiding the stock Windows taskbar and starting with Windows are both off until you switch them on.</dd></div>
              <div><dt>Quit, and it comes back.</dt><dd>Quitting PrismTB shows the stock taskbar again on every monitor.</dd></div>
              <div><dt>A crash repairs itself.</dt><dd>PrismTB records what it changed. The next time it starts, it undoes any leftover change first. If you never start it again, signing out or restarting Windows brings the taskbar back.</dd></div>
              <div><dt>Local, with one exception.</dt><dd>Weather asks Open-Meteo using only the city text you type, and the partial text for suggestions. Nothing else leaves your PC. There are no accounts and no analytics.</dd></div>
            </dl>
          </div>

          <div className="s-two s-limits">
            <div className="s-head"><h3 className="s-h3-big">The honest limits</h3></div>
            <ul className="s-checks">
              <li><Dash /><span><b>Windows 10 is what it is tested on.</b> Windows 11 has a different taskbar inside, so hiding the stock one and the ^ button are the parts most likely to differ. On Windows 11 the ^ hides itself.</span></li>
              <li><Dash /><span><b>The installer is unsigned.</b> Windows will warn you about an unknown publisher. The Download section says what to click.</span></li>
              <li><Dash /><span><b>It uses memory.</b> It is built with Electron: roughly 110 MB with one bar and 140 MB with two.</span></li>
              <li><Dash /><span><b>It can't read your notifications.</b> The bell opens the Windows notification centre; PrismTB shows nothing from it itself.</span></li>
            </ul>
          </div>
        </section>

        {/* ---------- download ---------- */}
        <section id="download" className="s-section s-download" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-two">
            <div className="s-head">
              <h2>{published ? 'Get PrismTB.' : 'Get PrismTB soon.'}</h2>
              <p>
                {published
                  ? `Version ${SITE.version} for Windows 10, 64-bit. Free.`
                  : `Version ${SITE.version} is built and working. The first download is being published to GitHub Releases; until then you can read the source or build it yourself.`}
              </p>
            </div>
            <div className="s-dl">
              <div className="s-dl-row">
                <div><h3>Installer</h3><p>Installs for your user only, no admin needed. You choose the folder. <span className="s-mute">{SITE.installer.file} · {SITE.installer.size}</span></p></div>
                {published
                  ? <a className="s-btn s-btn-primary" href={releaseUrl(SITE.installer.file)}><Down />Download</a>
                  : <span className="s-btn s-btn-off" aria-disabled="true">Not published yet</span>}
              </div>
              <div className="s-dl-row">
                <div><h3>Portable</h3><p>One file you can run from anywhere, with nothing to install. <span className="s-mute">{SITE.portable.file} · {SITE.portable.size}</span></p></div>
                {published
                  ? <a className="s-btn s-btn-ghost" href={releaseUrl(SITE.portable.file)}><Down />Download</a>
                  : <span className="s-btn s-btn-off" aria-disabled="true">Not published yet</span>}
              </div>
              <div className="s-dl-row s-dl-src">
                <div><h3>Build it yourself</h3><p>Needs Node.js. From the repository folder:</p><pre><code>npm install{'\n'}npm run dev</code></pre></div>
                <a className="s-btn s-btn-ghost" href={SITE.repo}><Github />Repository</a>
              </div>
              <p className="s-smart"><b>SmartScreen warning?</b> Choose <b>More info</b>, then <b>Run anyway</b>. That is expected for an unsigned app. You can read every line on GitHub first.</p>
            </div>
          </div>
        </section>

        {/* ---------- faq ---------- */}
        <section id="faq" className="s-section" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-two">
            <div className="s-head"><h2>Questions.</h2></div>
            <div className="s-faq">
              <details><summary>How do I uninstall it?</summary><p>If you used the installer, open Windows Settings, Apps, find PrismTB and choose Uninstall. If you used the portable file, quit PrismTB and delete the file. Your settings stay in a folder called prismtb inside %APPDATA% until you delete that folder yourself.</p></details>
              <details><summary>Does it use much CPU?</summary><p>In testing it sat near zero when idle. The work it does is small: it checks your open windows and the CPU and RAM numbers every 2 seconds and the playing track every 8.</p></details>
              <details><summary>Where do I report a bug or ask for something?</summary><p>On GitHub, under Issues. Please say which Windows version you use and how many monitors, because most problems with a taskbar depend on those two things.</p></details>
            </div>
          </div>
        </section>
      </main>

      <footer className="s-footer">
        <div className="s-footer-top">
          <span className="s-brand"><PrismMark size={26} />PrismTB</span>
          <nav aria-label="Footer">
            <a href={SITE.repo}>GitHub</a>
            <a href={`${SITE.repo}/issues`}>Report a problem</a>
            <a href="#top">Back to top</a>
          </nav>
        </div>
        <p>Made by {SITE.author}. Free, with the source on GitHub.</p>
        <p className="s-mute">The bar on this page is the real PrismTB interface running on sample data: the weather, system numbers, music and open windows are made up.</p>
      </footer>

      {/* The live bar. It is the real app UI, fixed to the bottom of the viewport. */}
      <div className="bar-host" style={{ zoom: look.uiScale }}>
        <App embedded settings={look} onSettings={change} demo={demo} />
      </div>
      {hint && atTop && <p className="s-hint" aria-hidden="true">This bar is real. Hover the icons, open Start, switch looks.</p>}
    </div>
  )
}
