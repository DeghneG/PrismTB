import { useEffect, useRef, useState } from 'react'

const mmss = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
const Glyph = ({ d, plain }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke={plain ? 'none' : 'currentColor'} strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>

// The window that opens above the Now playing chip: cover, title, artist, progress and the media buttons.
function NowPlayingCard({ np, playing: reported }) {
  const [flip, setFlip] = useState(null) // a click shows its result at once; the next real reading replaces it
  const playing = flip ?? reported
  // The time shown: where the track was (base.pos) plus the seconds that played since (base.at).
  const base = useRef({ pos: np?.pos || 0, at: Date.now() })
  const [now, setNow] = useState(Date.now())
  const nowPos = () => { const d = np?.dur || 0; const p = base.current.pos + (playing ? (Date.now() - base.current.at) / 1000 : 0); return d ? Math.min(d, p) : p }
  useEffect(() => { base.current = { pos: np?.pos || 0, at: Date.now() }; setFlip(null); setNow(Date.now()) }, [np])
  useEffect(() => {
    if (!playing || !np?.dur) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [playing, np?.dur])
  const dur = np?.dur || 0
  const pos = dur ? nowPos() : 0
  const key = (k) => { if (k === 'playpause') { base.current = { pos: nowPos(), at: Date.now() }; setFlip(!playing) } window.prism?.mediaKey?.(k) }
  return (
    <div className="np-card panel" role="group" aria-label="Now playing">
      {np.art ? <img className="np-card-art" src={np.art} alt="" draggable="false" /> : <span className="np-card-art blank" aria-hidden="true" />}
      <div className="np-card-meta">
        <b title={np.title}>{np.title}</b>
        {np.artist && <span title={np.artist}>{np.artist}</span>}
      </div>
      {dur > 0 && (
        <div className="np-card-time">
          <span>{mmss(pos)}</span>
          <i><u style={{ width: (pos / dur) * 100 + '%' }} /></i>
          <span>{mmss(dur)}</span>
        </div>
      )}
      <div className="np-card-ctl">
        <button type="button" aria-label="Previous track" title="Previous" onClick={() => key('prev')}><Glyph d="M7 6v12M18 6l-8 6 8 6z" /></button>
        <button type="button" className="play" aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'} onClick={() => key('playpause')}>
          {playing ? <Glyph plain d="M7.5 5h3.5v14H7.5zM13 5h3.5v14H13z" /> : <Glyph plain d="M8 5v14l11-7z" />}
        </button>
        <button type="button" aria-label="Next track" title="Next" onClick={() => key('next')}><Glyph d="M17 6v12M6 6l8 6-8 6z" /></button>
      </div>
    </div>
  )
}

function Ring({ value, label }) {
  const r = 11, c = 2 * Math.PI * r
  return (
    <svg width="26" height="26" viewBox="0 0 30 30" aria-label={`${label} ${value}%`}>
      <circle cx="15" cy="15" r={r} fill="none" stroke="var(--hair)" strokeWidth="3" />
      <circle
        cx="15" cy="15" r={r} fill="none" stroke="var(--accent-ink)" strokeWidth="3" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 15 15)"
        style={{ transition: 'stroke-dashoffset .6s ease' }}
      />
    </svg>
  )
}

export default function LeftIsland({ stats, np, weather, hasCity, onSetup, show, gaming = null }) {
  const parts = [show.showWeather, show.showSystem, show.showMusic]
  if (!parts.some(Boolean)) return null
  const playing = np?.status === 'Playing'
  const track = np?.title ? `${np.title}${np.artist ? ' · ' + np.artist : ''}` : null
  return (
    <div className="island side left">
      {show.showWeather && (
        <>
      {weather && !weather.error ? (
        <button className="chip static" aria-label="Weather" tabIndex={-1}>
          <span><b>{weather.temp}°C</b><small>{weather.text}</small></span>
        </button>
      ) : (
        <button className="chip" aria-label="Weather" onClick={onSetup}>
          <span><b>--°</b><small>{hasCity ? weather?.error || 'Loading…' : 'Set city'}</small></span>
        </button>
      )}
        </>
      )}
      {show.showWeather && show.showSystem && <span className="sep tight" />}
      {show.showSystem && (
      <button className="chip static" aria-label="System monitor" tabIndex={-1}>
        <Ring value={stats.cpu} label="CPU" />
        <Ring value={stats.ram} label="RAM" />
        <span><small>CPU {stats.cpu}%</small><small>RAM {stats.ram}%</small></span>
      </button>
      )}
      {gaming && (
        <>
          <span className="sep tight" />
          <button className="chip stat static" tabIndex={-1} aria-label={'GPU ' + (gaming.gpu ?? 'unknown')}><span><small>GPU</small><b>{gaming.gpu == null ? '--' : gaming.gpu + '%'}</b></span></button>
          <button tabIndex={-1} className={'chip static stat ping' + (gaming.ping == null ? '' : gaming.ping > 120 ? ' bad' : gaming.ping > 60 ? ' meh' : ' good')} aria-label={'Net ' + (gaming.ping ?? 'unknown')} title="Round-trip time to the internet (Cloudflare), not the game server"><span><small>NET</small><b>{gaming.ping == null ? '--' : gaming.ping + ' ms'}</b></span></button>
        </>
      )}
      {(show.showWeather || show.showSystem) && show.showMusic && <span className="sep tight" />}
      {show.showMusic && (
      <div className="np-wrap" onPointerEnter={() => window.prism?.mediaKey?.('warm')}>
        <button className="chip np" aria-label="Now playing">
          {np?.art
            ? <img className={'np-art' + (playing ? '' : ' paused')} src={np.art} alt="" draggable="false" />
            : <span className={'eq' + (playing ? '' : ' paused')}><i /><i /><i /></span>}
          {track && <span className="np-text">{track}</span>}
        </button>
        {np?.title && <NowPlayingCard np={np} playing={playing} />}
      </div>
      )}
    </div>
  )
}
