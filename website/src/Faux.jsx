// Sample desktop windows drawn from plain shapes. They exist so the bar has a believable desktop to sit on:
// none of it is real content, and the page labels the demo data as made up.

export function Win({ title, className = '', style, children }) {
  return (
    <div className={`s-fwin ${className}`} style={style} aria-hidden="true">
      <div className="s-fwin-bar"><i /><i /><i /><span>{title}</span></div>
      <div className="s-fwin-body">{children}</div>
    </div>
  )
}

const Line = ({ w, c = 'rgba(255,255,255,.16)', h = 8 }) => <span className="s-line" style={{ width: w + '%', height: h, background: c }} />

export const CodeBody = () => (
  <div className="s-code">
    {[[34, '#7aa2ff'], [58, 'rgba(255,255,255,.2)'], [46, '#d8b4fe'], [64, 'rgba(255,255,255,.2)'], [28, '#86efac'], [52, 'rgba(255,255,255,.2)'], [40, '#fde68a'], [60, 'rgba(255,255,255,.2)'], [22, '#7aa2ff'], [48, 'rgba(255,255,255,.2)'], [36, '#d8b4fe']].map(([w, c], i) => (
      <div key={i} className="s-code-row"><em>{i + 1}</em><Line w={w} c={c} h={7} /></div>
    ))}
  </div>
)

export const BrowserBody = () => (
  <div className="s-browser">
    <div className="s-addr"><span /></div>
    <div className="s-hero-block" />
    <div className="s-cols"><Line w={92} /><Line w={74} /><Line w={84} /><Line w={52} /></div>
  </div>
)

// The track the sample bar and the sample player both show.
export const DEMO_TRACK = { title: 'Glass Hours', artist: 'Sample artist', pos: 74, dur: 192 }
const mmss = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
export const PlayerBody = () => (
  <div className="s-player">
    <div className="s-art" />
    <div className="s-meta"><b>{DEMO_TRACK.title}</b><span>{DEMO_TRACK.artist}</span></div>
    <div className="s-time"><span>{mmss(DEMO_TRACK.pos)}</span><div className="s-prog"><span style={{ width: (DEMO_TRACK.pos / DEMO_TRACK.dur) * 100 + '%' }} /></div><span>{mmss(DEMO_TRACK.dur)}</span></div>
    <div className="s-ctrl"><i /><i className="play" /><i /></div>
  </div>
)

export const FilesBody = () => (
  <div className="s-files">
    {['#f59e0b', '#0284c7', '#7c3aed', '#16a34a', '#e11d48', '#475569', '#f59e0b', '#0284c7'].map((c, i) => (
      <div key={i} className="s-file"><span style={{ background: c }} /><Line w={80} h={6} /></div>
    ))}
  </div>
)

// Ready-made groups of windows, positioned in a 1280 x 720 desktop (the stage's design size).
export function Desk({ variant = 'a' }) {
  if (variant === 'b') {
    return (
      <>
        <Win title="Documents" style={{ left: 70, top: 70, width: 470, height: 330 }}><FilesBody /></Win>
        <Win title="New tab" className="front" style={{ left: 380, top: 150, width: 640, height: 400 }}><BrowserBody /></Win>
      </>
    )
  }
  if (variant === 'c') {
    return <Win title="App.jsx" className="front" style={{ left: 150, top: 80, width: 980, height: 500 }}><CodeBody /></Win>
  }
  return (
    <>
      <Win title="New tab" style={{ left: 60, top: 60, width: 560, height: 400 }}><BrowserBody /></Win>
      <Win title="App.jsx" className="front" style={{ left: 420, top: 140, width: 640, height: 400 }}><CodeBody /></Win>
      <Win title="Now playing" style={{ left: 860, top: 50, width: 300, height: 250 }}><PlayerBody /></Win>
    </>
  )
}
