import { useCallback, useEffect, useRef, useState } from 'react'
import App from '@app/App.jsx'
import LeftIsland from '@app/components/LeftIsland.jsx'
import RightIsland from '@app/components/RightIsland.jsx'
import { QuickPanel, CalendarPanel } from '@app/components/TrayPanels.jsx'
import '@app/bar.css'
import '@app/skins.css'
import './site.css'
import { SITE, releaseUrl, latestUrl } from './site.config.js'
import Stage from './Stage.jsx'
import Film from './Film.jsx'
import { Win, CodeBody, BrowserBody, PlayerBody } from './Faux.jsx'
import { Dash, Down, Github, PrismMark, Windows } from './icons.jsx'

// The look the demo bars start with, and what each part of the page asks the main bar to wear while it is in view.
const BASE_LOOK = {
  theme: 'dark', accent: '#7cc4ff', style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false,
  showWeather: true, showSystem: true, showMusic: true, city: 'Manila', cityLat: null, cityLon: null, pins: null,
}
const MONITOR_LOOK = { ...BASE_LOOK, style: 'clear', accent: '#9be564' }
const ACCENTS = ['#7cc4ff', '#ff8fb1', '#9be564', '#ffb454']
const STYLES = [['islands', 'Islands'], ['bar', 'Bar'], ['clear', 'Clear']]

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Sample numbers so the bars look alive. None of this is real data and the footer says so.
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

// What each tab makes the big sample desktop show.
const TABS = [
  { id: 'preview', title: 'Hover for a live preview', text: 'Rest on a running app to see each of its windows.', stage: { hover: 'browser' } },
  { id: 'pin', title: 'Pin what you like', text: 'Right-click to pin, unpin or move. The Start menu pins too.', stage: { menu: 'code' } },
  { id: 'start', title: 'Its own Start menu', text: 'Your apps with their real icons, and the power buttons.', stage: { panel: 'start' } },
  { id: 'search', title: 'Search that does sums', text: 'Apps, quick maths and the web from one box.', stage: { panel: 'search', query: '12*(3+4)' } },
]

function Theatre({ demo }) {
  const [tab, setTab] = useState('preview')
  const [nonce, setNonce] = useState(0) // choosing a tab again resets the stage, even if the visitor closed the menu
  const cur = TABS.find((t) => t.id === tab)
  return (
    <>
      <div className="s-tabs" role="tablist" aria-label="What the bar can do">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setNonce((n) => n + 1) }}>
            <span className="s-tab-title">{t.title}</span>
            <span className="s-tab-text">{t.text}</span>
          </button>
        ))}
      </div>
      <Stage appKey={tab + nonce} look={BASE_LOOK} demo={demo} desk="a" wall="a" {...cur.stage} label={`The bar showing: ${cur.title}`} />
    </>
  )
}

// The side islands and panels, shown as the real components laid out together.
function Glance({ demo }) {
  const [audio, setAudio] = useState({ volume: 62, muted: false })
  const tray = { net: { type: 'wifi', name: 'Home Wi-Fi', connected: true }, audio, battery: null, chevron: true }
  return (
    <div className="s-collage">
      <LeftIsland stats={demo.stats} np={demo.np} weather={demo.weather} hasCity onSetup={() => {}} show={BASE_LOOK} />
      <RightIsland tray={tray} panel={null} onPanel={() => {}} onSettings={() => {}} />
      <QuickPanel tray={tray} setVolume={(v) => setAudio({ volume: v, muted: false })} setMute={(m) => setAudio((a) => ({ ...a, muted: m }))} />
      <CalendarPanel />
    </div>
  )
}

export default function Site() {
  const [look, setLook] = useState(BASE_LOOK)
  const touched = useRef(false) // once the visitor drives the bars, the page stops re-skinning the main one on scroll
  const [hint, setHint] = useState(true)
  const [atTop, setAtTop] = useState(true)
  const demo = useDemoData()
  // The bar's self-running hover preview would cover the hero text on narrow screens, so it is for wide ones only.
  const [wide] = useState(() => window.matchMedia('(min-width: 1181px)').matches)

  const change = useCallback((patch) => {
    touched.current = true
    setLook((l) => ({ ...l, ...patch }))
  }, [])

  // While a section is in view it asks the main bar to wear a look that fits what it is saying.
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

  // The hint above the main bar shows only at the top of the page, and goes away for good once the visitor uses the bar.
  useEffect(() => {
    const used = (e) => { if (e.target.closest('.bar-host .island, .bar-host .panel')) setHint(false) }
    document.addEventListener('mousedown', used)
    const onScroll = () => setAtTop(window.scrollY < window.innerHeight * 0.45)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { document.removeEventListener('mousedown', used); window.removeEventListener('scroll', onScroll) }
  }, [])

  const pickLook = (key) => {
    change({ theme: 'dark', accent: BASE_LOOK.accent, style: key })
  }
  const lookActive = look.style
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
        {/* ---------- hero: a sample desktop, with the live bar at its foot ---------- */}
        <section id="top" className="s-hero" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-hero-desk" aria-hidden="true">
            <Win title="New tab" className="d1"><BrowserBody /></Win>
            <Win title="App.jsx" className="d2 front"><CodeBody /></Win>
            <Win title="Now playing" className="d3"><PlayerBody /></Win>
          </div>

          <div className="s-hero-copy">
            <h1>Your taskbar, now <em>floating glass.</em></h1>
            <p className="s-lead">
              PrismTB swaps the flat Windows taskbar for glass islands. Real apps, real tray, a bar on every monitor.
              The one at the bottom of this page is live.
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
            <div className="s-try-looks" role="radiogroup" aria-label="Try a look on the live bar">
              <span>Try a look</span>
              {STYLES.map(([key, name]) => (
                <button key={key} type="button" role="radio" aria-checked={lookActive === key} className={lookActive === key ? 'on' : ''} onClick={() => pickLook(key)}>{name}</button>
              ))}
            </div>
            <p className="s-phone-note">PrismTB is a Windows desktop app. On a small screen you are seeing a preview of its dock.</p>
          </div>
        </section>

        {/* ---------- the film ---------- */}
        <section id="film" className="s-film-sec" aria-label="See PrismTB in action">
          <div className="s-center"><h2>See it in 30 seconds.</h2></div>
          <Film look={BASE_LOOK} demo={demo} />
        </section>

        {/* ---------- a real taskbar ---------- */}
        <section id="taskbar" className="s-section" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-intro">
            <h2>A real taskbar. Not a skin.</h2>
            <p>Your actual windows, previews, pinning, Start and search. Pick one and watch the bar do it.</p>
          </div>
          <Theatre demo={demo} />
        </section>

        {/* ---------- glance ---------- */}
        <section id="glance" className="s-section s-glance" data-look='{"style":"bar","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-two s-two-flip">
            <div className="s-head">
              <h2>Everything, at a glance.</h2>
              <p>Weather, CPU, what's playing, volume, the calendar. Without opening a thing.</p>
              <ul className="s-bullets">
                <li>Volume and network are the real Windows ones.</li>
                <li>The ^ opens Windows' own hidden-icons flyout, so every icon keeps its menus.</li>
                <li>The bell opens the Windows notification centre.</li>
              </ul>
            </div>
            <Glance demo={demo} />
          </div>
        </section>

        {/* ---------- make it yours ---------- */}
        <section id="looks" className="s-section s-looks">
          <div className="s-intro">
            <h2>Make it yours.</h2>
            <p>Change anything here. The bar on this page changes with it.</p>
          </div>
          <div className="s-looks-grid">
            <Stage look={look} onLook={change} demo={demo} desk="b" wall="b" label="A sample desktop wearing the look you choose" />
            <div className="s-controls">
              <Choice label="Style" value={look.style} options={STYLES} onChange={(v) => change({ style: v })} />
              <Choice
                label="Theme" value={look.theme}
                options={[['dark', 'Dark'], ['light', 'Light']]}
                onChange={(v) => change({ theme: v })}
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
          <div className="s-intro">
            <h2>A bar on every screen.</h2>
            <p>Windows stop above each bar instead of sliding under it. Prefer one? Set Show bar on to Main only and your other monitors keep their normal taskbar.</p>
          </div>
          <div className="s-monitors">
            <Stage look={MONITOR_LOOK} demo={demo} desk="a" wall="a" reserve label="First monitor with its own bar" />
            <Stage className="s-monitor-b" look={MONITOR_LOOK} demo={demo} desk="c" wall="b" reserve label="Second monitor with its own bar" />
          </div>
          <p className="s-caption">The dashed line is each bar's reserved strip. Each extra bar costs roughly 25 MB of memory.</p>
        </section>

        {/* ---------- safe ---------- */}
        <section id="safe" className="s-section" data-look='{"style":"islands","theme":"dark","accent":"#ffb454"}'>
          <div className="s-intro">
            <h2>Safe to try. Easy to undo.</h2>
            <p>Replacing part of Windows should never cost you your taskbar. This is exactly what PrismTB does.</p>
          </div>
          <ol className="s-flow">
            <li><h3>You switch it on</h3><p>Hiding the stock taskbar, and starting with Windows, are both off until you choose them.</p></li>
            <li><h3>PrismTB takes over</h3><p>It hides the stock taskbar, and writes down every change it made.</p></li>
            <li><h3>You quit</h3><p>The stock taskbar comes straight back on every monitor.</p></li>
            <li><h3>Or it crashes</h3><p>The next launch undoes any leftover change first. If you never start it again, signing out or restarting Windows brings the taskbar back.</p></li>
          </ol>

          <div className="s-two s-limits">
            <div className="s-head">
              <h3 className="s-h3-big">Local, with one exception.</h3>
              <p>Weather asks Open-Meteo using only the city text you type, plus the partial text for suggestions. Nothing else leaves your PC. No accounts, no analytics.</p>
            </div>
            <div>
              <h3 className="s-h3-big s-limits-title">The honest limits</h3>
              <ul className="s-checks">
                <li><Dash /><span><b>Windows 10 is what it is tested on.</b> Windows 11 has a different taskbar inside, so hiding the stock one and the ^ button are most likely to differ. On Windows 11 the ^ hides itself.</span></li>
                <li><Dash /><span><b>The installer is unsigned.</b> Windows will warn you about an unknown publisher. The Download section says what to click.</span></li>
                <li><Dash /><span><b>It uses memory.</b> It is built with Electron: roughly 110 MB with one bar and 140 MB with two.</span></li>
                <li><Dash /><span><b>It can't read your notifications.</b> The bell opens the Windows notification centre; PrismTB shows nothing from it itself.</span></li>
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- download ---------- */}
        <section id="download" className="s-section s-download" data-look='{"style":"islands","theme":"dark","accent":"#7cc4ff"}'>
          <div className="s-center">
            <h2>{published ? 'Get PrismTB.' : 'Get PrismTB soon.'}</h2>
            <p>
              {published
                ? `Version ${SITE.version} for Windows 10, 64-bit. Free.`
                : `Version ${SITE.version} is built and working. The first download is being published to GitHub Releases; until then you can read the source or build it yourself.`}
            </p>
          </div>
          <div className="s-dl">
            <div className="s-dl-opt">
              <h3>Installer</h3>
              <p>For your user only, no admin needed. You choose the folder.</p>
              <span className="s-mute">{SITE.installer.file} · {SITE.installer.size}</span>
              {published
                ? <a className="s-btn s-btn-primary" href={releaseUrl(SITE.installer.file)}><Down />Download installer</a>
                : <span className="s-btn s-btn-off" aria-disabled="true">Not published yet</span>}
            </div>
            <div className="s-dl-opt">
              <h3>Portable</h3>
              <p>One file you can run from anywhere. Nothing to install.</p>
              <span className="s-mute">{SITE.portable.file} · {SITE.portable.size}</span>
              {published
                ? <a className="s-btn s-btn-ghost" href={releaseUrl(SITE.portable.file)}><Down />Download portable</a>
                : <span className="s-btn s-btn-off" aria-disabled="true">Not published yet</span>}
            </div>
            <div className="s-dl-opt">
              <h3>Build it yourself</h3>
              <p>Needs Node.js. From the repository folder:</p>
              <pre><code>npm install{'\n'}npm run dev</code></pre>
              <a className="s-btn s-btn-ghost" href={SITE.repo}><Github />Repository</a>
            </div>
          </div>
          <p className="s-smart"><b>SmartScreen warning?</b> Choose <b>More info</b>, then <b>Run anyway</b>. That is expected for an unsigned app, and you can read every line on GitHub first.</p>
        </section>

        {/* ---------- faq ---------- */}
        <section id="faq" className="s-section">
          <div className="s-center"><h2>Questions.</h2></div>
          <div className="s-faq">
            <details><summary>How do I uninstall it?</summary><p>If you used the installer, open Windows Settings, Apps, find PrismTB and choose Uninstall. If you used the portable file, quit PrismTB and delete the file. Your settings stay in a folder called prismtb inside %APPDATA% until you delete that folder yourself.</p></details>
            <details><summary>Does it use much CPU?</summary><p>In testing it sat near zero when idle. The work it does is small: it checks your open windows and the CPU and RAM numbers every 2 seconds and the playing track every 8.</p></details>
            <details><summary>Where do I report a bug or ask for something?</summary><p>On GitHub, under Issues. Please say which Windows version you use and how many monitors, because most problems with a taskbar depend on those two things.</p></details>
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
        <p className="s-mute">Every bar on this page is the real PrismTB interface running on sample data: the weather, system numbers, music, windows and desktops are made up.</p>
      </footer>

      {/* The main live bar. It is the real app UI, fixed to the bottom of the viewport. */}
      <div className="bar-host" style={{ zoom: look.uiScale }}>
        <App embedded settings={look} onSettings={change} demo={demo} demoHover={wide ? { id: 'browser', delay: 2800, duration: 6500 } : undefined} />
      </div>
      {hint && atTop && <p className="s-hint" aria-hidden="true">This bar is real. Hover the icons, open Start, switch looks.</p>}
    </div>
  )
}
