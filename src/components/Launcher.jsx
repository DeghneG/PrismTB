import { useEffect, useMemo, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { Search, Calc, Globe } from './Icons.jsx'

const DEMO_APPS = ['Calculator', 'Chrome', 'Notepad', 'Paint', 'Spotify', 'Visual Studio Code', 'Word', 'Excel'].map((n) => ({ name: n, path: 'demo:' + n }))
const PREFERRED = ['chrome', 'edge', 'firefox', 'visual studio code', 'code', 'spotify', 'word', 'excel', 'powerpoint', 'notepad', 'calculator', 'paint', 'photos', 'settings', 'terminal', 'figma', 'discord', 'steam']

const iconCache = new Map()
function AppIcon({ app }) {
  const [src, setSrc] = useState(iconCache.get(app.path) || null)
  useEffect(() => {
    if (src || !window.prism) return
    let dead = false
    window.prism.appIcon(app.path).then((u) => {
      if (u) iconCache.set(app.path, u)
      if (!dead) setSrc(u)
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

export default function Launcher({ mode, onClose }) {
  const [apps, setApps] = useState([])
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [confirm, setConfirm] = useState(null)
  const input = useRef(null)
  const root = useRef(null)
  usePanelIn(root)

  useEffect(() => {
    if (window.prism) window.prism.listApps().then(setApps)
    else setApps(DEMO_APPS)
    window.prism?.takeFocus()
    setTimeout(() => input.current?.focus(), 30)
  }, [])
  useEffect(() => { input.current?.focus() }, [mode])
  useEffect(() => window.prism?.onBlur(onClose), [onClose])

  const query = q.trim().toLowerCase()
  const results = useMemo(() => {
    if (!query) return []
    const out = []
    const m = tryMath(q)
    if (m !== null) out.push({ kind: 'calc', label: `${q.trim()} = ${m}`, value: m })
    apps
      .map((a) => ({ a, s: score(a.name, query) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => y.s - x.s || x.a.name.localeCompare(y.a.name))
      .slice(0, 7)
      .forEach((x) => out.push({ kind: 'app', app: x.a, label: x.a.name }))
    out.push({ kind: 'web', label: `Search the web for “${q.trim()}”` })
    return out
  }, [apps, q, query])

  const pinned = useMemo(() => {
    const picked = []
    for (const p of PREFERRED) {
      const a = apps.find((x) => x.name.toLowerCase().includes(p) && !picked.includes(x))
      if (a) picked.push(a)
      if (picked.length >= 12) break
    }
    return picked.length ? picked : apps.slice(0, 12)
  }, [apps])

  const run = (r) => {
    if (r.kind === 'app') window.prism?.openApp(r.app.path)
    else if (r.kind === 'web') window.prism?.webSearch(q)
    else if (r.kind === 'calc') { navigator.clipboard?.writeText(r.value).catch(() => {}); return }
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
            <li key={i} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(r)}>
              {r.kind === 'app' ? <AppIcon app={r.app} /> : <span className="ico ph">{r.kind === 'calc' ? <Calc /> : <Globe />}</span>}
              <span className="rl">{r.label}</span>
              <small>{r.kind === 'app' ? 'App' : r.kind === 'calc' ? 'Enter copies' : 'Web'}</small>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {mode === 'start' && (
            <>
              <div className="sec">Pinned</div>
              <div className="pgrid">
                {pinned.map((a) => (
                  <button key={a.path} className="pitem" onClick={() => { window.prism?.openApp(a.path); onClose() }}>
                    <AppIcon app={a} /><span>{a.name}</span>
                  </button>
                ))}
              </div>
              <div className="sec">All apps</div>
              <div className="alist">
                {apps.map((a) => (
                  <button key={a.path} className="aitem" onClick={() => { window.prism?.openApp(a.path); onClose() }}>
                    <AppIcon app={a} /><span>{a.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === 'search' && <div className="hint">Type an app name, a sum like <b>12*(3+4)</b>, or anything to search the web.</div>}
        </>
      )}

      {mode === 'start' && !query && (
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
