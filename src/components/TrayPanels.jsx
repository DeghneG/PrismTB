import { useEffect, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { ChevL, ChevR } from './Icons.jsx'
import { NetIcon, VolIcon, BatteryIcon } from './RightIsland.jsx'

const mixIcons = new Map()
function MixIcon({ app }) {
  const [src, setSrc] = useState(app.path ? mixIcons.get(app.path) || null : null)
  useEffect(() => {
    if (!app.path || mixIcons.has(app.path) || !window.prism) return
    let dead = false
    window.prism.exeIcon(app.path).then((u) => { if (u) mixIcons.set(app.path, u); if (!dead) setSrc(u) })
    return () => { dead = true }
  }, [app.path])
  return src ? <img className="mx-ico" src={src} alt="" draggable="false" /> : <span className="mx-ico ph">{app.name[0]}</span>
}

function MixRow({ app }) {
  const held = useHeld(app.volume)
  const shown = held.shown
  const commit = () => { if (held.value !== null) { window.prism?.setAppVolume(app.name, held.value); held.done() } }
  return (
    <div className={'mx-row' + (app.active ? ' live' : '')}>
      <MixIcon app={app} />
      <span className="mx-name" title={app.name}>{app.name}</span>
      <input
        type="range" min="0" max="100" value={shown} aria-label={app.name + ' volume'} style={{ '--pct': shown + '%' }}
        onChange={(e) => held.drag(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit}
      />
      <button className="chip icon mx-mute" aria-label={(app.muted ? 'Unmute ' : 'Mute ') + app.name} aria-pressed={app.muted} onClick={() => window.prism?.setAppMute(app.name, !app.muted)}>
        <VolIcon volume={shown} muted={app.muted || shown === 0} />
      </button>
    </div>
  )
}

// One slider per program that has an audio session, like the Windows volume mixer. Refreshes while the panel is open.
const DEMO_APPS = [
  { name: 'Music', volume: 70, muted: false, active: true },
  { name: 'Browser', volume: 45, muted: false, active: true },
  { name: 'Game chat', volume: 90, muted: false, active: false },
  { name: 'Notifications', volume: 30, muted: true, active: false },
]
// A slider keeps the value you picked for a moment after you let go. Windows reports the old level for a second or
// two, and showing that made the bar jump back before settling.
function useHeld(real) {
  const [v, setV] = useState(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return {
    shown: v ?? real,
    drag: (n) => { clearTimeout(timer.current); setV(n) },
    done: () => { clearTimeout(timer.current); timer.current = setTimeout(() => setV(null), 2500) },
    value: v,
  }
}

function Mixer() {
  const [apps, setApps] = useState(window.prism?.getAudioApps ? null : DEMO_APPS) // the website's sample bar has no real apps
  useEffect(() => {
    if (!window.prism?.getAudioApps) return
    let dead = false, busy = false
    const go = () => { if (busy) return; busy = true; window.prism.getAudioApps().then((r) => { if (!dead && r && Array.isArray(r.apps)) setApps(r.apps) }).finally(() => { busy = false }) }
    go()
    const t = setInterval(go, 2500)
    return () => { dead = true; clearInterval(t) }
  }, [])
  if (apps === null) return null
  return (
    <div className="mixer" role="group" aria-label="Volume per app">
      <div className="mx-title">Apps</div>
      {apps.length === 0 ? <small className="mx-empty">No app is playing sound</small> : apps.map((a) => <MixRow key={a.name} app={a} />)}
    </div>
  )
}

export function QuickPanel({ tray, setVolume, setMute }) {
  const { net, audio, battery } = tray
  const held = useHeld(audio.volume)
  const root = useRef(null)
  usePanelIn(root)
  const shown = held.shown
  return (
    <div ref={root} className="panel quick" role="dialog" aria-label="Quick settings">
      <div className="qrow">
        <button className="chip icon" aria-label={audio.muted ? 'Unmute' : 'Mute'} onClick={() => setMute(!audio.muted)}>
          <VolIcon volume={shown} muted={audio.muted} />
        </button>
        <input
          type="range" min="0" max="100" value={shown} aria-label="Volume"
          style={{ '--pct': shown + '%' }}
          onChange={(e) => held.drag(Number(e.target.value))}
          onPointerUp={() => { if (held.value !== null) { setVolume(held.value); held.done() } }}
          onKeyUp={() => { if (held.value !== null) { setVolume(held.value); held.done() } }}
        />
        <small className="qv">{audio.muted ? 'Muted' : shown + '%'}</small>
      </div>
      <Mixer />
      <div className="qrow tiles">
        <div className={'qtile' + (net.connected ? ' on' : '')}>
          <NetIcon type={net.type} />
          <span><b>{net.type === 'wifi' ? 'Wi-Fi' : net.type === 'ethernet' ? 'Network' : 'Offline'}</b><small>{net.name}</small></span>
        </div>
        {battery && (
          <div className="qtile">
            <BatteryIcon level={battery.level} charging={battery.charging} />
            <span><b>{Math.round(battery.level * 100)}%</b><small>{battery.charging ? 'Charging' : 'On battery'}</small></span>
          </div>
        )}
      </div>
      <div className="qrow foot">
        <button className="seg-btn" onClick={() => window.prism?.shellKey('quick')}>Open Windows quick settings</button>
        <button className="seg-btn" onClick={() => window.prism?.launch('settings')}>Settings</button>
      </div>
    </div>
  )
}

const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

// The clock and month grid on their own, so the Work panel can hold them too.
export function CalendarMini() {
  const [today, setToday] = useState(new Date())
  useEffect(() => { const i = setInterval(() => setToday(new Date()), 1000); return () => clearInterval(i) }, [])
  const [cur, setCur] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const first = (cur.getDay() + 6) % 7 // Monday-first offset
  const days = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate()
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const isToday = (d) => d && d === today.getDate() && cur.getMonth() === today.getMonth() && cur.getFullYear() === today.getFullYear()
  const shift = (n) => setCur(new Date(cur.getFullYear(), cur.getMonth() + n, 1))
  return (
    <>
      <div className="big">
        <b>{today.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</b>
        <small>{today.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</small>
      </div>
      <div className="chead">
        <b>{cur.toLocaleDateString([], { month: 'long', year: 'numeric' })}</b>
        <span>
          <button className="chip icon" aria-label="Previous month" onClick={() => shift(-1)}><ChevL /></button>
          <button className="chip icon" aria-label="Next month" onClick={() => shift(1)}><ChevR /></button>
        </span>
      </div>
      <div className="cgrid">
        {DOW.map((d) => <small key={d} className="dow">{d}</small>)}
        {cells.map((d, i) => <span key={i} className={'cd' + (isToday(d) ? ' today' : '')}>{d}</span>)}
      </div>
    </>
  )
}

export function CalendarPanel() {
  const root = useRef(null)
  usePanelIn(root)
  return <div ref={root} className="panel calendar" role="dialog" aria-label="Calendar"><CalendarMini /></div>
}
