import { useEffect, useState } from 'react'
import { PIXEL } from '../pixel.js'

// App icons are fetched once per path and cached for the session.
const exeIcons = new Map()
function useExeIcon(path) {
  const [loaded, setLoaded] = useState({ path, src: path ? exeIcons.get(path) || null : null })
  const src = !path ? null : loaded.path === path ? loaded.src : exeIcons.get(path) || null
  useEffect(() => {
    if (!path || src || !window.prism?.exeIcon) return
    let dead = false
    window.prism.exeIcon(path).then((u) => {
      if (u) exeIcons.set(path, u)
      if (!dead) setLoaded({ path, src: u })
    })
    return () => { dead = true }
  }, [path, src])
  return src
}

// Hover card: one row per window. Click a row to bring that window forward; the X asks it to close.
const MicIcon = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
const HeadsetIcon = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></svg>

// Discord's mute and deafen, driven by the keybinds the user set in Discord and in PrismTB settings.
function DiscordActions({ keys, onSetup }) {
  const muteOn = !!(keys && keys.mute), deafenOn = !!(keys && keys.deafen)
  if (!muteOn && !deafenOn) {
    return <button type="button" className="pv-setup" onClick={onSetup}>Set up Mute and Deafen</button>
  }
  return (
    <div className="pv-actions">
      {muteOn && <button type="button" className="pv-act" aria-label="Toggle mute" onClick={() => window.prism?.discordToggle('mute')}><MicIcon />Mute</button>}
      {deafenOn && <button type="button" className="pv-act" aria-label="Toggle deafen" onClick={() => window.prism?.discordToggle('deafen')}><HeadsetIcon />Deafen</button>}
    </div>
  )
}

function Preview({ app, thumbs, discord }) {
  const isDiscord = !!discord && app.windows.some((w) => /(^|[\\/])discord\.exe$/i.test(w.exe || ''))
  return (
    <div className="preview panel">
      {app.windows.slice(0, 4).map((w) => {
        const name = w.title || w.name
        return (
          <div className="pv-row" key={w.id}>
            <button type="button" className="pv-main" aria-label={'Switch to ' + name} onClick={() => window.prism?.focus(w.id)}>
              <span
                className={'pv-thumb' + (thumbs[w.id] ? ' has' : '')}
                style={{ '--g1': app.g1 || '#444', '--g2': app.g2 || '#222', backgroundImage: thumbs[w.id] ? 'url(' + thumbs[w.id] + ')' : undefined }}
              />
              <span className="pv-title">{name}</span>
            </button>
            <button type="button" className="pv-x" aria-label={'Close ' + name} title="Close window" onClick={() => window.prism?.closeWindow(w.id)}>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        )
      })}
      {isDiscord && <DiscordActions keys={discord.keys} onSetup={discord.onSetup} />}
    </div>
  )
}

// Right-click menu: pin an unpinned app, or unpin / reorder a pinned one.
function SlotMenu({ item, index, count, onPin, onUnpin, onMove, close }) {
  const act = (fn) => () => { fn(); close() }
  return (
    <div className="ctx panel" role="menu" aria-label={item.label + ' options'}>
      <div className="ctx-title">{item.label}</div>
      {item.extra && <button role="menuitem" onClick={act(() => onPin(item))}>Pin to dock</button>}
      {item.pinned && <button role="menuitem" onClick={act(() => onUnpin(item))}>Unpin from dock</button>}
      {item.pinned && index > 0 && <button role="menuitem" onClick={act(() => onMove(item, -1))}>Move left</button>}
      {item.pinned && index < count - 1 && <button role="menuitem" onClick={act(() => onMove(item, 1))}>Move right</button>}
    </div>
  )
}

function Slot({ item, sys, onClick, menu, forced, discord }) {
  const neutral = !sys && (item.extra || item.custom)
  const icon = useExeIcon(neutral ? item.iconPath : null)
  const [thumbs, setThumbs] = useState({})
  const loadThumbs = () => {
    if (!window.prism || !item.windows?.length) return
    window.prism.getThumbs(item.windows.slice(0, 4).map((w) => w.id)).then(setThumbs)
  }
  const open = menu && menu.openId === item.id
  const cls = 'slot' + (item.running ? ' open' : '') + (item.active ? ' active' : '') + (open ? ' menu-open' : '') + (forced ? ' force-hover' : '')
  const style = sys ? undefined : { '--g1': item.g1, '--g2': item.g2 }
  return (
    <div className={cls} onMouseEnter={loadThumbs}>
      <button
        className={'tb-btn' + (sys ? ' sys' : '') + (neutral ? ' extra' : '') + (item.active ? ' active' : '')}
        style={style}
        aria-label={item.label}
        data-app={item.id}
        aria-haspopup={menu ? 'menu' : undefined}
        onClick={onClick}
        onContextMenu={menu ? (e) => { e.preventDefault(); menu.setOpenId(open ? null : item.id) } : undefined}
      >
        {neutral && icon ? (
          <img className="app-icon" src={icon} alt="" draggable="false" />
        ) : item.letter ? (
          <span className="letter">{item.letter}</span>
        ) : (
          <>
            <svg viewBox="0 0 24 24" className={'line' + (item.fill ? ' start' : '')}>
              <path d={item.d} />
            </svg>
            {PIXEL[item.id] && <svg viewBox="0 0 11 11" className="px" shapeRendering="crispEdges" aria-hidden="true"><path d={PIXEL[item.id]} /></svg>}
          </>
        )}
      </button>
      {!sys && <span className="pill" />}
      <div className="tip">{item.label}</div>
      {item.running && item.windows?.length > 0 && <Preview app={item} thumbs={thumbs} discord={discord} />}
      {open && <SlotMenu item={item} index={menu.index} count={menu.count} onPin={menu.onPin} onUnpin={menu.onUnpin} onMove={menu.onMove} close={() => menu.setOpenId(null)} />}
    </div>
  )
}

// hoverId / menuId: a demo can hold a hover preview or a right-click menu open on an app (by id).
export default function Dock({ sys, dock, onApp, onSys, onPin, onUnpin, onMove, hoverId = null, menuId = null, discord = null }) {
  const [openId, setOpenId] = useState(menuId)
  useEffect(() => { setOpenId(menuId) }, [menuId])

  // The menu closes on any click outside it, on Escape, or when the bar loses focus.
  useEffect(() => {
    if (!openId) return
    const down = (e) => { if (!e.target.closest('.ctx')) setOpenId(null) }
    const key = (e) => e.key === 'Escape' && setOpenId(null)
    document.addEventListener('mousedown', down, true)
    window.addEventListener('keydown', key)
    const off = window.prism?.onBlur(() => setOpenId(null))
    return () => { document.removeEventListener('mousedown', down, true); window.removeEventListener('keydown', key); off?.() }
  }, [openId])

  const menuFor = (index, count) => ({ openId, setOpenId, index, count, onPin, onUnpin, onMove })
  return (
    <nav className="island dock" aria-label="PrismTB dock">
      <div className="group">
        {sys.map((a) => <Slot key={a.id} item={a} sys onClick={() => onSys(a)} />)}
      </div>
      <span className="sep" />
      <div className="group" data-group="pinned">
        {dock.pinned.map((a, i) => <Slot key={a.id} item={a} forced={hoverId === a.id} discord={discord} onClick={() => onApp(a)} menu={menuFor(i, dock.pinned.length)} />)}
      </div>
      {dock.extras.length > 0 && <span className="sep" />}
      {dock.extras.length > 0 && (
        <div className="group" data-group="extras">
          {dock.extras.map((a) => <Slot key={a.id} item={a} discord={discord} onClick={() => onApp(a)} menu={menuFor(0, 0)} />)}
        </div>
      )}
    </nav>
  )
}
