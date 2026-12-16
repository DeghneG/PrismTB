import { useEffect, useMemo, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { Search, Calc, Globe, TimerIcon, Swap } from './Icons.jsx'
import { parseTimer, convertUnits, parseCurrency, convertCurrency, fmtDuration } from '../quick.js'

const DEMO_APPS = ['Calculator', 'Chrome', 'Notepad', 'Paint', 'Spotify', 'Visual Studio Code', 'Word', 'Excel'].map((n) => ({ name: n, path: 'demo:' + n }))
const PREFERRED = ['chrome', 'edge', 'firefox', 'visual studio code', 'code', 'spotify', 'word', 'excel', 'powerpoint', 'notepad', 'calculator', 'paint', 'photos', 'settings', 'terminal', 'figma', 'discord', 'steam']

const iconCache = new Map()
// The loaded icon is remembered together with the path it belongs to. When a list reuses this component for a
// different app (search results change as you type), a stale icon is ignored instead of shown.
function AppIcon({ app }) {
  const [loaded, setLoaded] = useState({ path: app.path, src: iconCache.get(app.path) || null })
  const src = loaded.path === app.path ? loaded.src : iconCache.get(app.path) || null
  useEffect(() => {
    if (src || !window.prism) return
    let dead = false
    window.prism.appIcon(app.path).then((u) => {
      if (u) iconCache.set(app.path, u)
      if (!dead) setLoaded({ path: app.path, src: u })
    })
    return () => { dead = true }
  }, [app.path, src])
  return src
    ? <img className="ico" src={src} alt="" draggable="false" />
    : <span className="ico ph">{app.name[0]}</span>
}

function score(name, q) {
  const n = name.toLowerCase()
  if (n === q) return 100
  if (n.startsWith(q)) return 90
  if (n.split(/[\s\-_.]+/).some((w) => w.startsWith(q))) return 75
  if (n.includes(q)) return 60
  let i = 0
  for (const ch of n) if (ch === q[i]) i++
  return i === q.length ? 30 : 0
}

// Whitelist-only arithmetic: digits, operators, parens, spaces, decimal point.
function tryMath(q) {
  if (!/^[\d+\-*/().%^\s]+$/.test(q) || !/[+\-*/%^]/.test(q) || !/\d/.test(q)) return null
  try {
    const v = Function('"use strict"; return (' + q.replace(/\^/g, '**') + ')')()
    return typeof v === 'number' && Number.isFinite(v) ? String(Math.round(v * 1e10) / 1e10) : null
  } catch { return null }
}

export default function Launcher({ mode, onClose, onPin, embedded = false, initialQuery = '' }) {
  const [apps, setApps] = useState([])
  const [q, setQ] = useState(initialQuery)
  const [sel, setSel] = useState(0)
  const [confirm, setConfirm] = useState(null)
  const [ctx, setCtx] = useState(null) // right-click menu: { x, y, app }
  const input = useRef(null)
  const root = useRef(null)
  usePanelIn(root)

  useEffect(() => {
    if (window.prism) window.prism.listApps().then(setApps)
    else setApps(DEMO_APPS)
    window.prism?.takeFocus()
    input.current?.focus()
    setTimeout(() => input.current?.focus(), 30)
  }, [])
  useEffect(() => { input.current?.focus() }, [mode])
  useEffect(() => window.prism?.onBlur(onClose), [onClose])

  // Currency needs the day's exchange rates: asked for the first time someone types a conversion, then remembered.
  const cur = useMemo(() => parseCurrency(q), [q])
  const [rates, setRates] = useState(undefined) // undefined: not asked yet, 'loading', null: unreachable, or { rates, stale }
  useEffect(() => {
    if (!cur || rates !== undefined || !window.prism?.getRates) return
    setRates('loading')
    window.prism.getRates().then((r) => setRates(r || null)).catch(() => setRates(null))
  }, [cur, rates])

  const query = q.trim().toLowerCase()
  const results = useMemo(() => {
    if (!query) return []
    const out = []
    const m = tryMath(q)
    if (m !== null) out.push({ kind: 'calc', label: `${q.trim()} = ${m}`, value: m })
    const tm = parseTimer(q)
    if (tm) out.push({ kind: 'timer', label: 'Timer: ' + fmtDuration(tm.ms) + (tm.name ? ' · ' + tm.name : ''), ms: tm.ms, name: tm.name })
    const un = convertUnits(q)
    if (un) out.push({ kind: 'unit', label: un.text, value: un.value })
    if (cur) {
      const done = rates && rates !== 'loading' ? convertCurrency(cur, rates.rates) : null
      if (done) out.push({ kind: 'currency', label: done.text + (rates.stale ? ' (old rates)' : ''), value: done.value })
      else if (rates === 'loading') out.push({ kind: 'note', label: 'Getting today\'s exchange rates…' })
      else if (rates === null && window.prism) out.push({ kind: 'note', label: 'Can\'t reach the exchange rates right now. Are you online?' })
    }
    apps
      .map((a) => ({ a, s: score(a.name, query) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => y.s - x.s || x.a.name.localeCompare(y.a.name))
      .slice(0, 7)
      .forEach((x) => out.push({ kind: 'app', app: x.a, label: x.a.name }))
    out.push({ kind: 'web', label: `Search the web for “${q.trim()}”` })
    return out
  }, [apps, q, query, cur, rates])

  const pinned = useMemo(() => {
    const picked = []
    for (const p of PREFERRED) {
      const a = apps.find((x) => x.name.toLowerCase().includes(p) && !picked.includes(x))
      if (a) picked.push(a)
      if (picked.length >= 12) break
    }
    return picked.length ? picked : apps.slice(0, 12)
  }, [apps])

  const openCtx = (e, app) => {
    e.preventDefault()
    const box = root.current.getBoundingClientRect()
    setCtx({ x: Math.min(e.clientX - box.left, box.width - 150), y: Math.min(e.clientY - box.top, box.height - 60), app })
  }
  useEffect(() => {
    if (!ctx) return
    const down = (e) => { if (!e.target.closest('.ctx')) setCtx(null) }
    document.addEventListener('mousedown', down, true)
    return () => document.removeEventListener('mousedown', down, true)
  }, [ctx])

  const run = (r) => {
    if (r.kind === 'app') window.prism?.openApp(r.app.path)
    else if (r.kind === 'web') window.prism?.webSearch(q)
    else if (r.kind === 'timer') window.prism?.startTimer(r.ms, r.name)
    else if (r.kind === 'calc' || r.kind === 'unit' || r.kind === 'currency') { navigator.clipboard?.writeText(r.value).catch(() => {}); return }
    else if (r.kind === 'note') return
    onClose()
  }

  const onKey = (e) => {
    if (!results.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => (s + 1) % results.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => (s - 1 + results.length) % results.length) }
    else if (e.key === 'Enter') run(results[Math.min(sel, results.length - 1)])
  }

  const power = (a) => {
    if (a === 'lock') { window.prism?.power('lock'); onClose(); return }
    if (confirm === a) { window.prism?.power(a); onClose() }
    else { setConfirm(a); setTimeout(() => setConfirm((c) => (c === a ? null : c)), 3000) }
  }

  return (
    <div ref={root} className={'panel launcher ' + mode} role="dialog" aria-label={mode === 'search' ? 'Search' : 'Start'}>
      <div className="lq">
        <Search />
        <input
          ref={input} value={q} placeholder={mode === 'search' ? 'Search apps, calculate, or the web' : 'Type to search apps'}
          onChange={(e) => { setQ(e.target.value); setSel(0) }} onKeyDown={onKey} spellCheck="false"
        />
      </div>

      {query ? (
        <ul className="results" role="listbox">
          {results.map((r, i) => (
            <li key={r.kind === 'app' ? r.app.path : r.kind} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(r)} onContextMenu={r.kind === 'app' ? (e) => openCtx(e, r.app) : undefined}>
              {r.kind === 'app' ? <AppIcon app={r.app} /> : <span className="ico ph">{r.kind === 'calc' ? <Calc /> : r.kind === 'timer' ? <TimerIcon /> : r.kind === 'unit' || r.kind === 'currency' ? <Swap /> : <Globe />}</span>}
              <span className="rl">{r.label}</span>
              <small>{r.kind === 'app' ? 'App' : r.kind === 'timer' ? 'Enter starts' : r.kind === 'calc' || r.kind === 'unit' || r.kind === 'currency' ? 'Enter copies' : r.kind === 'note' ? '' : 'Web'}</small>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {mode === 'start' && (
            <>
              <div className="sec">Suggested</div>
              <div className="pgrid">
                {pinned.map((a) => (
                  <button key={a.path} className="pitem" onClick={() => { window.prism?.openApp(a.path); onClose() }} onContextMenu={(e) => openCtx(e, a)}>
                    <AppIcon app={a} /><span>{a.name}</span>
                  </button>
                ))}
              </div>
              <div className="sec">All apps</div>
              <div className="alist">
                {apps.map((a) => (
                  <button key={a.path} className="aitem" onClick={() => { window.prism?.openApp(a.path); onClose() }} onContextMenu={(e) => openCtx(e, a)}>
                    <AppIcon app={a} /><span>{a.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === 'search' && <div className="hint">Type an app name, a sum like <b>12*(3+4)</b>, <b>timer 5m</b>, <b>10 km in miles</b>, <b>5 usd to eur</b>, or anything to search the web.</div>}
        </>
      )}

      {ctx && (
        <div className="ctx panel in-launcher" role="menu" style={{ left: ctx.x, top: ctx.y }}>
          <div className="ctx-title">{ctx.app.name}</div>
          <button role="menuitem" onClick={() => { onPin(ctx.app); setCtx(null) }}>Pin to dock</button>
        </div>
      )}

      {mode === 'start' && !query && !embedded && (
        <div className="power">
          {['lock', 'sleep', 'restart', 'shutdown'].map((a) => (
            <button key={a} className={'seg-btn' + (confirm === a ? ' danger' : '')} onClick={() => power(a)}>
              {confirm === a ? `Confirm ${a}` : a}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
