import { useEffect, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { SCENES, WORK_ITEMS } from '../scenes.js'
import { fmtClock } from '../quick.js'
import { CalendarMini } from './TrayPanels.jsx'
import { GamesShelf } from './GamesShelf.jsx'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
export const SceneIcon = ({ id }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" {...S} aria-hidden="true">
    {id === 'gaming' ? <path d="M7 8h10a4 4 0 0 1 4 4l-1 4a2 2 0 0 1-3.4 1L15 15H9l-1.6 2A2 2 0 0 1 4 16l-1-4a4 4 0 0 1 4-4zM8 10.5v3M6.5 12h3M16 11.5h.01M18 13h.01" />
      : id === 'work' ? <path d="M3 8h18v11H3zM9 8V5h6v3M3 13h18" />
        : <path d="M12 3l2.5 6 6.5.5-5 4.3 1.6 6.4L12 16.6 6.4 20.2 8 13.8 3 9.5 9.5 9z" />}
  </svg>
)

// The scene picker that opens from the bar's scene button.
export function ScenePanel({ scene, onPick, keyText }) {
  const root = useRef(null)
  usePanelIn(root)
  return (
    <div ref={root} className="panel scenes" role="dialog" aria-label="Scenes">
      <div className="sec">Scene</div>
      {SCENES.map((s) => (
        <button key={s.id} type="button" role="menuitemradio" aria-checked={scene === s.id} className={'scene-opt' + (scene === s.id ? ' on' : '')} onClick={() => onPick(s.id)}>
          <SceneIcon id={s.id} /><span><b>{s.name}</b><small>{s.hint}</small></span>
        </button>
      ))}
      {keyText && <small className="hint-line">{keyText} switches to the next scene. The bar always starts on Default.</small>}
    </div>
  )
}

// Shown each time you switch to Work: what do you want in front of you?
export function WorkPicker({ picks, onStart }) {
  const root = useRef(null)
  usePanelIn(root)
  const [p, setP] = useState(picks)
  return (
    <div ref={root} className="panel work-pick" role="dialog" aria-label="Set up Work">
      <div className="sec">What do you need for this session?</div>
      {WORK_ITEMS.map((w) => (
        <label key={w.id} className="check"><input type="checkbox" checked={!!p[w.id]} onChange={(e) => setP({ ...p, [w.id]: e.target.checked })} />{w.name}</label>
      ))}
      <button type="button" className="seg-btn on" onClick={() => onStart(p)}>Start working</button>
    </div>
  )
}

function Focus() {
  const [, tick] = useState(0)
  const [t, setT] = useState([])
  useEffect(() => {
    const p = window.prism
    p?.getTimers?.().then((l) => Array.isArray(l) && setT(l))
    const off = p?.onTimers?.((l) => setT(l || []))
    const i = setInterval(() => tick((n) => n + 1), 1000)
    return () => { off && off(); clearInterval(i) }
  }, [])
  const focus = t.find((x) => x.label === 'Focus' || x.label === 'Break')
  const start = (min, label) => { if (focus) window.prism?.cancelTimer(focus.id); window.prism?.startTimer(min * 60000, label) }
  return (
    <section className="w-sec" aria-label="Focus timer">
      <div className="sec">Focus timer</div>
      {focus ? (
        <div className="w-focus"><b>{fmtClock(focus.endsAt - Date.now())}</b><small>{focus.label}</small><button type="button" className="seg-btn" onClick={() => window.prism?.cancelTimer(focus.id)}>Stop</button></div>
      ) : (
        <div className="w-row">
          <button type="button" className="seg-btn" onClick={() => start(25, 'Focus')}>Focus 25 min</button>
          <button type="button" className="seg-btn" onClick={() => start(50, 'Focus')}>50 min</button>
          <button type="button" className="seg-btn" onClick={() => start(5, 'Break')}>Break 5 min</button>
        </div>
      )}
    </section>
  )
}

function Notes({ value, onChange }) {
  const [text, setText] = useState(value)
  const t = useRef(null)
  const edit = (v) => { setText(v); clearTimeout(t.current); t.current = setTimeout(() => onChange(v), 600) } // saved a moment after you stop typing
  useEffect(() => () => clearTimeout(t.current), [])
  return (
    <section className="w-sec" aria-label="Quick notes">
      <div className="sec">Quick notes</div>
      <textarea className="w-notes" aria-label="Quick notes text" placeholder="Jot something down. It is kept for next time." value={text} maxLength={4000} onChange={(e) => edit(e.target.value)} />
    </section>
  )
}

function WindowsAndClip({ windows, activeId, clip, onSay }) {
  return (
    <section className="w-sec" aria-label="Windows and clipboard">
      <div className="sec">Windows</div>
      <div className="w-list">
        {windows.length === 0 ? <small className="games-empty">No open windows.</small> : windows.slice(0, 8).map((w) => (
          <button key={w.id} type="button" className={'w-item' + (w.id === activeId ? ' on' : '')} onClick={() => window.prism?.focus(w.id)} title={w.title}>
            <b>{w.name}</b><small>{w.title}</small>
          </button>
        ))}
      </div>
      <div className="sec">Clipboard</div>
      <div className="w-list">
        {clip.length === 0 ? <small className="games-empty">Copy something and it appears here, until you leave Work.</small> : clip.map((c, i) => (
          <button key={i} type="button" className="w-item clip" onClick={() => { window.prism?.copyClip(c); onSay('Copied again') }} title="Copy again">
            <span>{c}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

// Work: only what you picked.
export function WorkPanel({ picks, notes, onNotes, windows, activeId, clip, onSay }) {
  const root = useRef(null)
  usePanelIn(root)
  return (
    <div ref={root} className="panel work" role="dialog" aria-label="Work">
      {picks.clock && <section className="w-sec" aria-label="Clock and calendar"><CalendarMini /></section>}
      {picks.focus && <Focus />}
      {picks.notes && <Notes value={notes} onChange={onNotes} />}
      {picks.windows && <WindowsAndClip windows={windows} activeId={activeId} clip={clip} onSay={onSay} />}
      {!picks.clock && !picks.focus && !picks.notes && !picks.windows && <small className="games-empty">Nothing picked. Switch scenes and back to choose again.</small>}
    </div>
  )
}

// Gaming: the games shelf as its own panel.
export function GamesPanel({ onClose }) {
  const root = useRef(null)
  usePanelIn(root)
  return (
    <div ref={root} className="panel games-panel" role="dialog" aria-label="Games">
      <GamesShelf onPlay={(g) => { window.prism?.launchGame(g.id); onClose() }} />
    </div>
  )
}
