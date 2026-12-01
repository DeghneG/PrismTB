import { useEffect, useMemo, useState } from 'react'
import { APPS } from '../data.js'

const icons = new Map()
function useIcon(path, kind) {
  const [src, setSrc] = useState(path ? icons.get(path) || null : null)
  useEffect(() => {
    if (!path || icons.has(path) || !window.prism) return
    let dead = false
    const get = kind === 'app' ? window.prism.appIcon : window.prism.exeIcon
    get(path).then((u) => { if (u) icons.set(path, u); if (!dead) setSrc(u) })
    return () => { dead = true }
  }, [path, kind])
  return src
}

function Glyph({ d }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
}

function PinIcon({ pin }) {
  const base = pin.builtin ? APPS.find((a) => a.id === pin.id) : null
  const src = useIcon(pin.builtin ? null : pin.exe || pin.lnk, 'exe')
  if (base) return <span className="de-ico glyph"><Glyph d={base.d} /></span>
  return src ? <img className="de-ico" src={src} alt="" draggable="false" /> : <span className="de-ico glyph">{(pin.label || '?')[0]}</span>
}

function PickIcon({ app }) {
  const src = useIcon(app.path, 'app')
  return src ? <img className="de-ico" src={src} alt="" draggable="false" /> : <span className="de-ico glyph">{app.name[0]}</span>
}

const Arrow = ({ up }) => <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>
const X = () => <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>

// Choose which apps sit on the dock: remove, reorder, and add any installed app (shown with its real icon).
export default function DockEditor({ pins, onAdd, onRemove, onMove, onReset }) {
  const [adding, setAdding] = useState(false)
  const [apps, setApps] = useState([])
  const [q, setQ] = useState('')
  useEffect(() => {
    if (!adding || apps.length) return
    if (window.prism) window.prism.listApps().then(setApps)
  }, [adding, apps.length])
  const found = useMemo(() => {
    const s = q.trim().toLowerCase()
    return apps.filter((a) => !s || a.name.toLowerCase().includes(s)).slice(0, 40)
  }, [apps, q])

  return (
    <div className="dock-editor">
      <ul className="de-list" aria-label="Pinned apps">
        {pins.map((p, i) => (
          <li key={p.id} className="de-row" data-pin={p.id}>
            <PinIcon pin={p} />
            <span className="de-name">{p.builtin ? (APPS.find((a) => a.id === p.id) || {}).label : p.label}</span>
            <button type="button" className="de-btn" aria-label={'Move ' + p.id + ' up'} disabled={i === 0} onClick={() => onMove(p, -1)}><Arrow up /></button>
            <button type="button" className="de-btn" aria-label={'Move ' + p.id + ' down'} disabled={i === pins.length - 1} onClick={() => onMove(p, 1)}><Arrow /></button>
            <button type="button" className="de-btn" aria-label={'Remove ' + p.id} onClick={() => onRemove(p)}><X /></button>
          </li>
        ))}
        {pins.length === 0 && <li className="de-empty">Nothing pinned. Add an app below.</li>}
      </ul>
      <div className="de-actions">
        <button type="button" className="seg-btn" onClick={() => setAdding(!adding)}>{adding ? 'Done' : 'Add app'}</button>
        <button type="button" className="seg-btn" onClick={onReset}>Reset to defaults</button>
      </div>
      {adding && (
        <div className="de-picker">
          <input className="de-search" placeholder="Search installed apps" aria-label="Search installed apps" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <ul className="de-results">
            {found.map((a) => (
              <li key={a.path}>
                <button type="button" className="de-pick" data-name={a.name} onClick={() => onAdd(a)}><PickIcon app={a} /><span>{a.name}</span></button>
              </li>
            ))}
            {found.length === 0 && <li className="de-empty">No apps found.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
