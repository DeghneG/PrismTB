import { useEffect, useRef, useState } from 'react'

const covers = new Map() // game id -> picture, kept while the bar runs
const icons = new Map()

// Hours played, said the way a person would: "45 min", "3.5 h", "120 h".
export function playedText(g) {
  if (g.running) return 'Playing now'
  const s = g.seconds || 0
  if (!g.lastPlayed && s < 60) return 'Not played yet'
  if (s < 60) return 'Under a minute'
  if (s < 3600) return Math.floor(s / 60) + ' min played'
  const h = s / 3600
  return (h < 10 ? Math.round(h * 10) / 10 : Math.round(h)) + ' h played'
}

function Cover({ game }) {
  const [src, setSrc] = useState(covers.get(game.id) || icons.get(game.id) || null)
  const [isIcon, setIsIcon] = useState(!covers.has(game.id) && icons.has(game.id))
  useEffect(() => {
    const p = window.prism
    if (!p || covers.has(game.id) || icons.has(game.id)) return
    let dead = false
    const fallback = () => (game.exe ? p.exeIcon(game.exe).then((u) => { if (u) icons.set(game.id, u); if (!dead && u) { setSrc(u); setIsIcon(true) } }) : null)
    if (game.hasCover) p.gameCover(game.id).then((u) => { if (u) { covers.set(game.id, u); if (!dead) { setSrc(u); setIsIcon(false) } } else fallback() })
    else fallback()
    return () => { dead = true }
  }, [game.id, game.hasCover, game.exe])
  return (
    <span className={'gcover' + (isIcon ? ' icon' : '')}>
      {src ? <img src={src} alt="" draggable="false" /> : <b>{game.name[0]}</b>}
    </span>
  )
}

// The Start menu's games row: recent games first, with the hours played. Click starts one, right-click takes it off the shelf.
// What the website's sample bar shows (no real launcher is read there).
const DEMO_GAMES = [
  { id: 'd1', name: 'Skyfall Arena', seconds: 0, lastPlayed: 3, running: true },
  { id: 'd2', name: 'Neon Drift', seconds: 41400, lastPlayed: 2, running: false },
  { id: 'd3', name: 'Pixel Quest', seconds: 7800, lastPlayed: 1, running: false },
  { id: 'd4', name: 'Echo Station', seconds: 0, lastPlayed: 0, running: false },
]

export function GamesShelf({ onPlay }) {
  const [games, setGames] = useState(window.prism?.listGames ? null : DEMO_GAMES)
  const [menu, setMenu] = useState(null) // right-click: { x, y, game }
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const p = window.prism
    if (!p?.listGames) return
    const go = () => p.listGames().then((l) => alive.current && Array.isArray(l) && setGames(l)).catch(() => {})
    go()
    const t = setInterval(go, 10000) // "Playing now" and the hours stay current while the menu is open
    return () => { alive.current = false; clearInterval(t) }
  }, [])
  if (games === null) return null
  const add = () => window.prism.addGame().then((l) => alive.current && Array.isArray(l) && setGames(l))
  return (
    <div className="games" role="group" aria-label="Games" onMouseDown={(e) => { if (menu && !e.target.closest('.ctx')) setMenu(null) }}>
      <div className="sec games-sec">
        <span>Games</span>
        <button className="seg-btn mini" aria-label="Add a game" onClick={add}>+ Add</button>
      </div>
      {games.length === 0 ? (
        <small className="games-empty">No games found yet. Play one and it shows up here, or add one by hand.</small>
      ) : (
        <div className="games-row">
          {games.slice(0, 12).map((g) => (
            <button key={g.id} className={'gitem' + (g.running ? ' running' : '')} aria-label={g.name} title={g.name + ' · ' + playedText(g)} onClick={() => onPlay(g)} onContextMenu={(e) => { e.preventDefault(); const b = e.currentTarget.closest('.games').getBoundingClientRect(); setMenu({ x: Math.max(0, Math.min(e.clientX - b.left, b.width - 170)), y: e.clientY - b.top, game: g }) }}>
              <Cover game={g} />
              <span className="gname">{g.name}</span>
              <small className="ghours">{playedText(g)}</small>
            </button>
          ))}
        </div>
      )}
      {menu && (
        <div className="ctx panel in-launcher" role="menu" style={{ left: menu.x, top: menu.y }}>
          <div className="ctx-title">{menu.game.name}</div>
          <button role="menuitem" onClick={() => { window.prism?.removeGame(menu.game.id).then((l) => alive.current && Array.isArray(l) && setGames(l)); setMenu(null) }}>Remove from games</button>
        </div>
      )}
    </div>
  )
}
