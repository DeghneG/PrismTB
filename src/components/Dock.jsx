import { useEffect, useState } from 'react'

// App icons are fetched once per exe and cached for the session.
const exeIcons = new Map()
function useExeIcon(exe) {
  const [src, setSrc] = useState(exe ? exeIcons.get(exe) || null : null)
  useEffect(() => {
    if (!exe || src || !window.prism?.exeIcon) return
    let dead = false
    window.prism.exeIcon(exe).then((u) => {
      if (u) exeIcons.set(exe, u)
      if (!dead) setSrc(u)
    })
    return () => { dead = true }
  }, [exe, src])
  return src
}

function Preview({ app, thumbs }) {
  return (
    <div className="preview panel">
      {app.windows.slice(0, 4).map((w) => (
        <div className="pv-row" key={w.id}>
          <div
            className={'pv-thumb' + (thumbs[w.id] ? ' has' : '')}
            style={{ '--g1': app.g1 || '#444', '--g2': app.g2 || '#222', backgroundImage: thumbs[w.id] ? 'url(' + thumbs[w.id] + ')' : undefined }}
          />
          <div className="pv-title">{w.title || w.name}</div>
        </div>
      ))}
    </div>
  )
}

function Slot({ item, sys, onClick }) {
  const icon = useExeIcon(item.extra ? item.exe : null)
  const [thumbs, setThumbs] = useState({})
  const loadThumbs = () => {
    if (!window.prism || !item.windows?.length) return
    window.prism.getThumbs(item.windows.slice(0, 4).map((w) => w.id)).then(setThumbs)
  }
  const cls = 'slot' + (item.running ? ' open' : '') + (item.active ? ' active' : '')
  const style = sys ? undefined : { '--g1': item.g1, '--g2': item.g2 }
  return (
    <div className={cls} onMouseEnter={loadThumbs}>
      <button
        className={'tb-btn' + (sys ? ' sys' : '') + (item.extra ? ' extra' : '') + (item.active ? ' active' : '')}
        style={style}
        aria-label={item.label}
        onClick={onClick}
      >
        {item.extra && icon ? (
          <img className="app-icon" src={icon} alt="" draggable="false" />
        ) : item.letter ? (
          <span className="letter">{item.letter}</span>
        ) : (
          <svg viewBox="0 0 24 24" className={item.fill ? 'start' : undefined}>
            <path d={item.d} />
          </svg>
        )}
      </button>
      {!sys && <span className="pill" />}
      <div className="tip">{item.label}</div>
      {item.running && item.windows?.length > 0 && <Preview app={item} thumbs={thumbs} />}
    </div>
  )
}

export default function Dock({ sys, dock, onApp, onSys }) {
  return (
    <nav className="island dock" aria-label="PrismTB dock">
      <div className="group">
        {sys.map((a) => <Slot key={a.id} item={a} sys onClick={() => onSys(a)} />)}
      </div>
      <span className="sep" />
      <div className="group">
        {dock.pinned.map((a) => <Slot key={a.id} item={a} onClick={() => onApp(a)} />)}
      </div>
      {dock.extras.length > 0 && <span className="sep" />}
      {dock.extras.length > 0 && (
        <div className="group">
          {dock.extras.map((a) => <Slot key={a.id} item={a} onClick={() => onApp(a)} />)}
        </div>
      )}
    </nav>
  )
}
