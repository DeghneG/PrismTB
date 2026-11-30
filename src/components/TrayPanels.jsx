import { useEffect, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { ChevL, ChevR } from './Icons.jsx'
import { NetIcon, VolIcon, BatteryIcon } from './RightIsland.jsx'

export function QuickPanel({ tray, setVolume, setMute }) {
  const { net, audio, battery } = tray
  const [v, setV] = useState(null) // local value while dragging
  const root = useRef(null)
  usePanelIn(root)
  const shown = v ?? audio.volume
  return (
    <div ref={root} className="panel quick" role="dialog" aria-label="Quick settings">
      <div className="qrow">
        <button className="chip icon" aria-label={audio.muted ? 'Unmute' : 'Mute'} onClick={() => setMute(!audio.muted)}>
          <VolIcon volume={shown} muted={audio.muted} />
        </button>
        <input
          type="range" min="0" max="100" value={shown} aria-label="Volume"
          style={{ '--pct': shown + '%' }}
          onChange={(e) => setV(Number(e.target.value))}
          onPointerUp={() => { if (v !== null) setVolume(v); setV(null) }}
          onKeyUp={() => { if (v !== null) { setVolume(v); setV(null) } }}
        />
        <small className="qv">{audio.muted ? 'Muted' : shown + '%'}</small>
      </div>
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

export function CalendarPanel() {
  const root = useRef(null)
  usePanelIn(root)
  const [today, setToday] = useState(new Date())
  useEffect(() => { const i = setInterval(() => setToday(new Date()), 1000); return () => clearInterval(i) }, [])
  const [cur, setCur] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const first = (cur.getDay() + 6) % 7 // Monday-first offset
  const days = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate()
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const isToday = (d) => d && d === today.getDate() && cur.getMonth() === today.getMonth() && cur.getFullYear() === today.getFullYear()
  const shift = (n) => setCur(new Date(cur.getFullYear(), cur.getMonth() + n, 1))
  return (
    <div ref={root} className="panel calendar" role="dialog" aria-label="Calendar">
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
    </div>
  )
}
