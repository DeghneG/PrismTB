import { useEffect, useState } from 'react'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }

export function NetIcon({ type }) {
  if (type === 'wifi') return <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" /><circle cx="12" cy="19.2" r=".6" fill="currentColor" /></svg>
  if (type === 'ethernet') return <svg viewBox="0 0 24 24" width="18" height="18" {...S}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M7 16v4M17 16v4M7 8v4M12 8v4M17 8v4" /></svg>
  return <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M3 3l18 18" /></svg>
}

export function VolIcon({ volume, muted }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...S}>
      <path d="M4 9v6h4l5 4V5L8 9z" />
      {muted || volume === 0 ? <path d="M17 9l5 6M22 9l-5 6" /> : (
        <>
          <path d="M16.5 9a4 4 0 0 1 0 6" />
          {volume > 55 && <path d="M19 6.5a8 8 0 0 1 0 11" />}
        </>
      )}
    </svg>
  )
}

export function BatteryIcon({ level, charging }) {
  const w = Math.max(1, Math.round(level * 12))
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" {...S}>
      <rect x="2" y="7" width="17" height="10" rx="2.5" />
      <path d="M21.5 10.5v3" />
      <rect x="4" y="9" width={w} height="6" rx="1" fill={level < 0.2 ? '#ff6b6b' : 'currentColor'} stroke="none" />
      {charging && <path d="M11.5 8l-2.5 4h4l-2.5 4" stroke="var(--bolt, #111)" strokeWidth="1.4" />}
    </svg>
  )
}

export default function RightIsland({ tray, panel, onPanel, onSettings }) {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const date = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
  const { net, audio, battery, chevron } = tray
  return (
    <div className="island side right">
      <button className="chip icon rs-opt" aria-label="Prism settings" onClick={onSettings}>
        <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" /></svg>
      </button>
      <span className="sep tight rs-opt" />
      {chevron && (
        <button
          className="chip icon chev" aria-label="Show hidden icons" title="Show hidden icons"
          onClick={(e) => window.prism?.showHiddenIcons(e.screenX)}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" {...S}><path d="M6 15l6-6 6 6" /></svg>
        </button>
      )}
      <button className={'chip tray' + (panel === 'quick' ? ' on' : '')} aria-label="Network, volume and battery" onClick={() => onPanel('quick')}>
        <NetIcon type={net.type} />
        <VolIcon volume={audio.volume} muted={audio.muted} />
        {battery && <><BatteryIcon level={battery.level} charging={battery.charging} /><small>{Math.round(battery.level * 100)}%</small></>}
      </button>
      <span className="sep tight" />
      <button className={'chip date' + (panel === 'calendar' ? ' on' : '')} aria-label="Date and time" onClick={() => onPanel('calendar')} style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 0 }}>
        <b>{time}</b><small>{date}</small>
      </button>
      <button className="chip icon bell" aria-label="Notifications" onClick={() => window.prism?.shellKey('notifications')}>
        <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path className="bell-body" d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7z" /><path className="bell-clap" d="M10 20a2 2 0 0 0 4 0" /></svg>
      </button>
    </div>
  )
}
