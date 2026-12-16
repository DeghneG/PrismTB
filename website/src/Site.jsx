import { useCallback, useEffect, useRef, useState } from 'react'
import App from '@app/App.jsx'
import '@app/bar.css'
import '@app/skins.css'
import './site.css'
import { SITE, latestUrl } from './site.config.js'
import Stage from './Stage.jsx'
import Promo from './Promo.jsx'
import Install from './Install.jsx'
import Faq from './Faq.jsx'
import { setupHeadlineReveals, setupSpectrumBar, setupSmoothScroll, setupFooterWordmark } from './reveals.js'
import { PrismInterlude } from './Interludes.jsx'
import { Win, CodeBody, BrowserBody, PlayerBody, DEMO_TRACK } from './Faux.jsx'
import { Dash, Down, Github, PrismMark, Windows } from './icons.jsx'

// The look the demo bars start with, and what each part of the page asks the main bar to wear while it is in view.
const BASE_LOOK = {
  theme: 'dark', accent: '#7cc4ff', style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false,
  showWeather: true, showSystem: true, showMusic: true, city: 'Manila', cityLat: null, cityLon: null, pins: null,
}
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
    np: { ...DEMO_TRACK, status: 'Playing' },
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

export default function Site() {
  const [look, setLook] = useState(BASE_LOOK)
  const touched = useRef(false) // once the visitor drives the bars, the page stops re-skinning the main one on scroll
  const [hint, setHint] = useState(true)
  // Full screen is how a web page hides the visitor's own taskbar: only PrismTB is left at the bottom of the screen.
  const [full, setFull] = useState(false)
  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
  const [atTop, setAtTop] = useState(true)
  const demo = useDemoData()
  useEffect(() => {
    // headlines rise out of a mask; a spectrum line follows your progress
    const stops = [setupSmoothScroll(), setupHeadlineReveals(), setupSpectrumBar(), setupFooterWordmark()]
    return () => stops.forEach((stop) => stop && stop())
  }, [])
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
          <a href="#looks">Make it yours</a>
          <a href="#safe">Safe to try</a>
          <a href="#install">Install</a>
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
              PrismTB swaps the flat Windows taskbar for floating glass islands. The one at the bottom of this page is live.
            </p>
            <div className="s-cta">
              <a className="s-btn s-btn-primary" href={latestUrl}>{published ? <Windows /> : <Github />}{published ? 'Download for Windows' : 'Get it on GitHub'}</a>
              {published
                ? <a className="s-btn s-btn-ghost" href={SITE.repo}><Github />View on GitHub</a>
                : <a className="s-btn s-btn-ghost" href="#film">See what it does<Down /></a>}
            </div>
            <p className="s-fine">
              {published
                ? `Free · open source · Windows 10 · v${SITE.version}`
                : 'Free · open source · Windows 10 · The first release is on its way'}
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

        <PrismInterlude />

        {/* ---------- the film ---------- */}
        <section id="film" className="s-section" aria-label="See PrismTB in action">
          <div className="s-center"><h2>See it in 30 seconds.</h2></div>
          <Promo />
        </section>

        {/* ---------- make it yours ---------- */}
        <section id="looks" className="s-section s-looks">
          <div className="s-intro">
            <h2>Make it yours.</h2>
            <p>Change anything here. The bar on this page changes with it.</p>
            {canFull && (
              <button type="button" className="s-fs" aria-pressed={full} onClick={toggleFull}>
                {full ? 'Show my taskbar' : 'Hide my taskbar'}
                <span>{full ? 'Or press Esc.' : 'Full screen, so only PrismTB is at the bottom.'}</span>
              </button>
            )}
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

        {/* ---------- safe ---------- */}
        <section id="safe" className="s-section" data-look='{"style":"islands","theme":"dark","accent":"#ffb454"}'>
          <div className="s-intro">
            <h2>Safe to try. Easy to undo.</h2>
            <p>Replacing part of Windows should never cost you your taskbar. This is exactly what PrismTB does.</p>
          </div>
          <ol className="s-flow">
            <li><h3>You switch it on</h3><p>Hiding the stock taskbar and starting with Windows are off until you choose them.</p></li>
            <li><h3>PrismTB takes over</h3><p>It hides the stock taskbar and writes down every change.</p></li>
            <li><h3>You quit</h3><p>The stock taskbar comes straight back.</p></li>
            <li><h3>Or it crashes</h3><p>The next launch undoes any leftover change.</p></li>
          </ol>

          <div className="s-two s-limits">
            <div className="s-head">
              <h3 className="s-h3-big">Local, with one exception.</h3>
              <p>Only the weather asks out, with the city you type. No accounts, no analytics.</p>
            </div>
            <div>
              <h3 className="s-h3-big s-limits-title">The honest limits</h3>
              <ul className="s-checks">
                <li><Dash /><span><b>Tested on Windows 10 only.</b> Windows 11 is untested.</span></li>
                <li><Dash /><span><b>The installer is unsigned.</b> Windows will warn you once.</span></li>
                <li><Dash /><span><b>It uses memory.</b> About 110 MB with one bar.</span></li>
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- get it: pick a file, then every click ---------- */}
        <Install />

        {/* ---------- faq ---------- */}
        <Faq />
      </main>

      <footer className="s-footer">
        <div className="s-footer-main">
          <div>
            <p className="s-footer-line">Your taskbar, in glass.</p>
            <p className="s-footer-sub">Free for Windows. Made by {SITE.author}, with the source on GitHub.</p>
          </div>
          <nav aria-label="Footer">
            <a href={SITE.repo}>GitHub</a>
            <a href={`${SITE.repo}/issues`}>Report a problem</a>
            <a href="#top">Back to top</a>
          </nav>
        </div>
        <p className="s-footer-note">Every bar on this page is the real PrismTB interface running on sample data: the weather, system numbers, music, windows and desktops are made up.</p>
        <div className="s-footer-mark" aria-hidden="true">{[...'PrismTB'].map((ch, i) => <span className="fm-l" key={i}>{ch}</span>)}</div>
      </footer>

      {/* The main live bar. It is the real app UI, fixed to the bottom of the viewport. */}
      <div className="bar-host" style={{ zoom: look.uiScale }}>
        <App embedded settings={look} onSettings={change} demo={demo} demoHover={wide ? { id: 'browser', delay: 2800, duration: 6500 } : undefined} />
      </div>
      {hint && atTop && <p className="s-hint" aria-hidden="true">This bar is real. Hover the icons, open Start, switch looks.</p>}
    </div>
  )
}
