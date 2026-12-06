import { useEffect, useState } from 'react'
import { TimerIcon } from './Icons.jsx'
import { fmtClock } from '../quick.js'
import { SceneIcon } from './Scenes.jsx'
import { SCENES } from '../scenes.js'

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

export function MicIcon({ muted }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" {...S}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" />
      {muted && <path d="M4 4l16 16" />}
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

export default function RightIsland({ tray, panel, onPanel, onSettings, onMic, micHint, timers = [], timerDone = null, onCancelTimer, onDismissTimer, scene = null, session = { game: null, since: 0 }, onPets }) {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const date = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
  const { net, audio, battery, chevron } = tray
  const sessionSecs = session.game ? Math.max(0, Math.floor((now.getTime() - session.since) / 1000)) : 0
  const sessionText = Math.floor(sessionSecs / 3600) + ':' + String(Math.floor(sessionSecs / 60) % 60).padStart(2, '0') + ':' + String(sessionSecs % 60).padStart(2, '0')
  return (
    <div className="island side right">
      <button className="chip icon rs-opt" aria-label="Prism settings" onClick={onSettings}>
        <svg viewBox="0 0 24 24" width="18" height="18" {...S}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" /></svg>
      </button>
      <span className="sep tight rs-opt" />
      {chevron && (
        <button
          className="chip icon chev" aria-label="Show hidden icons" title="Show hidden icons"
          onPointerEnter={() => window.prism?.primeHiddenIcons?.()}
          onClick={(e) => window.prism?.showHiddenIcons(e.screenX)}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" {...S}><path d="M6 15l6-6 6 6" /></svg>
        </button>
      )}
      {timerDone ? (
        <button className="chip timer done" aria-label="Timer finished, dismiss" onClick={onDismissTimer}>
          <TimerIcon /><b>{timerDone.label || 'Time is up'}</b>
        </button>
      ) : timers.length > 0 && (
        <button className="chip timer" aria-label={'Cancel timer, ' + fmtClock(timers[0].endsAt - Date.now()) + ' left'} title="Click to cancel" onClick={() => onCancelTimer && onCancelTimer(timers[0].id)}>
          <TimerIcon /><b data-hover="Cancel">{fmtClock(timers[0].endsAt - Date.now())}</b>{timers.length > 1 && <small>+{timers.length - 1}</small>}
        </button>
      )}
      {scene === 'gaming' && (
        <>
          <button className={'chip games-btn' + (panel === 'games' ? ' on' : '')} aria-label="Games" onClick={() => onPanel('games')}><SceneIcon id="gaming" /><b>Games</b></button>
          {session.game
            ? <span className="chip session live" role="timer" aria-label={'Playing ' + session.game.name + ', session time ' + sessionText} title={'Playing ' + session.game.name}><small>{session.game.name}</small><b>{sessionText}</b></span>
            : <span className="chip session idle" aria-label="No game detected yet" title="The session timer starts when a game is detected"><small>No game yet</small></span>}
        </>
      )}
      {scene === 'work' && (
        <button className={'chip work-btn' + (panel === 'work' || panel === 'workpick' ? ' on' : '')} aria-label="Work tools" onClick={() => onPanel('work')}><SceneIcon id="work" /><b>Work</b></button>
      )}
      {scene && onPets && (
        <button className={'chip icon pets-btn' + (panel === 'pets' ? ' on' : '')} aria-label="Pets" title="Pick and name your pet" onClick={onPets}>
          <svg viewBox="0 0 24 24" width="18" height="18" {...S} aria-hidden="true"><circle cx="6" cy="10" r="1.8" /><circle cx="10" cy="6" r="1.8" /><circle cx="15" cy="6" r="1.8" /><circle cx="19" cy="10" r="1.8" /><path d="M8 18c0-3 2-5 4-5s4 2 4 5c0 1.5-1.2 2-2.5 1.6-1-.3-2-.3-3 0C9.2 20 8 19.500 8 18z" /></svg>
        </button>
      )}
      {scene && (
        <button className={'chip icon scene-btn' + (panel === 'scenes' ? ' on' : '')} aria-label={'Scene: ' + SCENES.find((s) => s.id === scene).name} title="Switch scene" onClick={() => onPanel('scenes')}><SceneIcon id={scene} /></button>
      )}
      {audio.micPresent && (
        <button
          className={'chip icon mic' + (audio.micMuted ? ' muted' : '')} aria-label={audio.micMuted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={!!audio.micMuted}
          title={(audio.micMuted ? 'Microphone is muted' : 'Microphone is on') + (micHint ? ' (' + micHint + ')' : '')} onClick={onMic}
        >
          <MicIcon muted={audio.micMuted} />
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
