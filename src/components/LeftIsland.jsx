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

export default function LeftIsland({ stats, np, weather, hasCity, onSetup, show }) {
  const parts = [show.showWeather, show.showSystem, show.showMusic]
  if (!parts.some(Boolean)) return null
  const playing = np?.status === 'Playing'
  const track = np?.title ? `${np.title}${np.artist ? ' · ' + np.artist : ''}` : null
  return (
    <div className="island side left">
      {show.showWeather && (
        <>
      {weather && !weather.error ? (
        <button className="chip" aria-label="Weather" onClick={onSetup}>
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
      <button className="chip" aria-label="System monitor">
        <Ring value={stats.cpu} label="CPU" />
        <Ring value={stats.ram} label="RAM" />
        <span><small>CPU {stats.cpu}%</small><small>RAM {stats.ram}%</small></span>
      </button>
      )}
      {(show.showWeather || show.showSystem) && show.showMusic && <span className="sep tight" />}
      {show.showMusic && (
      <button className="chip np" aria-label="Now playing">
        {np?.art
          ? <img className={'np-art' + (playing ? '' : ' paused')} src={np.art} alt="" draggable="false" />
          : <span className={'eq' + (playing ? '' : ' paused')}><i /><i /><i /></span>}
        {track && <span className="np-text">{track}</span>}
      </button>
      )}
    </div>
  )
}
