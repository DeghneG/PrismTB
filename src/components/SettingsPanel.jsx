import { useEffect, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { Close } from './Icons.jsx'
import { ACCENTS } from '../data.js'
import { SKINS } from '../theme.js'
import DockEditor from './DockEditor.jsx'
import ColorWheel from './ColorWheel.jsx'

const NEON = ['#39ff88', '#00e5ff', '#ff2bd6', '#ffe600', '#ff3b3b', '#9d6bff'] // Gaming scene swatches

function Choice({ label, value, options, onChange }) {
  return (
    <div className="row">
      <span>{label}</span>
      <div className="seg">
        {options.map(([v, l]) => (
          <button key={String(v)} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
        ))}
      </div>
    </div>
  )
}

const onOff = [[true, 'On'], [false, 'Off']]

const keyName = (code) => (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ').replace('Backquote', '`').replace('BracketLeft', '[').replace('BracketRight', ']')
export const comboText = (c) => (c && c.code ? [c.ctrl && 'Ctrl', c.shift && 'Shift', c.alt && 'Alt', keyName(c.code)].filter(Boolean).join('+') : '')
const SUPPORTED = /^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-9]|2[0-4])|Numpad[0-9]|Backquote|Minus|Equal|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Space)$/

// Click, then press the keys. Escape cancels, Backspace clears.
function ShortcutField({ label, value, onChange }) {
  const [rec, setRec] = useState(false)
  const onKeyDown = (e) => {
    if (!rec) return
    e.preventDefault(); e.stopPropagation()
    if (e.key === 'Escape') return setRec(false)
    if (e.key === 'Backspace' || e.key === 'Delete') { onChange(null); return setRec(false) }
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key) || e.metaKey || !SUPPORTED.test(e.code)) return
    onChange({ ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey, code: e.code })
    setRec(false)
  }
  return (
    <div className="row">
      <span>{label}</span>
      <button type="button" className={'seg-btn key' + (rec ? ' rec' : '')} aria-label={label} onClick={() => setRec(true)} onKeyDown={onKeyDown} onBlur={() => setRec(false)}>
        {rec ? 'Press the keys…' : comboText(value) || 'Not set'}
      </button>
    </div>
  )
}

// Says so when another program already owns the shortcut (the key then does nothing here).
function MicKeyStatus({ micKey }) {
  const [st, setSt] = useState(null)
  useEffect(() => { let dead = false; const t = setTimeout(() => window.prism?.micKeyStatus?.().then((r) => !dead && setSt(r)), 250); return () => { dead = true; clearTimeout(t) } }, [micKey])
  if (st && st.key && !st.ok) return <small className="hint-line warn">Another program already uses this shortcut. Pick different keys.</small>
  if (st && !st.key) return <small className="hint-line warn">Use Ctrl or Alt with a key, so it doesn't steal a plain key.</small>
  return <small className="hint-line">Mutes your microphone for every program, and works inside games. The mic button on the bar turns red while muted.</small>
}

function SceneKeyStatus({ sceneKey }) {
  const [st, setSt] = useState(null)
  useEffect(() => { let dead = false; const t = setTimeout(() => window.prism?.sceneKeyStatus?.().then((r) => !dead && setSt(r)), 250); return () => { dead = true; clearTimeout(t) } }, [sceneKey])
  if (st && st.key && !st.ok) return <small className="hint-line warn">Another program already uses this shortcut. Pick different keys.</small>
  if (st && !st.key) return <small className="hint-line warn">Use Ctrl or Alt with a key, so it doesn't steal a plain key.</small>
  return <small className="hint-line">Switches to the next scene: Default, Gaming, Work. The bar always starts on Default.</small>
}

function Slider({ label, value, min, max, unit, onChange }) {
  return (
    <div className="row">
      <span>{label}</span>
      <input
        type="range" min={min} max={max} value={value} aria-label={label}
        style={{ '--pct': ((value - min) / (max - min)) * 100 + '%' }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <small className="qv">{value}{unit}</small>
    </div>
  )
}

const placeLabel = (p) => [p.name, p.region, p.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ')

// City box with live suggestions from Open-Meteo's geocoder.
function CityPicker({ settings, update }) {
  const [text, setText] = useState(settings.city || '')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState(-1)
  const touched = useRef(false)
  const reqId = useRef(0)

  useEffect(() => {
    if (!touched.current) return
    const q = text.trim()
    if (q.length < 2 || !window.prism?.searchCities) { setResults([]); return }
    const id = ++reqId.current
    const t = setTimeout(() => {
      window.prism.searchCities(q).then((r) => {
        if (id !== reqId.current) return // a newer search superseded this one
        setResults(r); setOpen(true); setSel(-1)
      })
    }, 280)
    return () => clearTimeout(t)
  }, [text])

  const pick = (p) => {
    const label = placeLabel(p)
    touched.current = false
    setText(label); setResults([]); setOpen(false)
    update({ city: label, cityLat: p.lat, cityLon: p.lon })
  }
  const submit = () => {
    if (open && sel >= 0 && results[sel]) return pick(results[sel])
    setOpen(false)
    update({ city: text.trim(), cityLat: null, cityLon: null })
  }
  const onKey = (e) => {
    if (!open || !results.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => (i + 1) % results.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => (i <= 0 ? results.length - 1 : i - 1)) }
    else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) }
  }
  return (
    <div className="citybox">
      <form className="row" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <span>Weather city</span>
        <input
          type="text" value={text} placeholder="Search for a city" role="combobox" aria-expanded={open} aria-autocomplete="list"
          onChange={(e) => { touched.current = true; setText(e.target.value) }} onKeyDown={onKey}
          onFocus={() => results.length && setOpen(true)}
        />
        <button className="seg-btn" type="submit">Set</button>
      </form>
      {open && results.length > 0 && (
        <ul className="suggest" role="listbox" aria-label="City suggestions">
          {results.map((p, i) => (
            <li key={p.lat + ',' + p.lon} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''}
              onMouseEnter={() => setSel(i)} onMouseDown={(e) => { e.preventDefault(); pick(p) }}>
              <b>{p.name}</b><small>{[p.region, p.country].filter(Boolean).join(', ')}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Updates come from GitHub Releases. The Setup build downloads them quietly and installs on restart.
function useUpdate() {
  const [st, setSt] = useState(null)
  useEffect(() => {
    const u = window.prism?.update
    if (!u) return
    let dead = false
    u.get().then((v) => { if (!dead) setSt(v) })
    const off = u.onChange(setSt)
    return () => { dead = true; off?.() }
  }, [])
  return st
}

// A notice at the top of Settings while a newer version is on its way or ready.
function UpdateBanner() {
  const st = useUpdate()
  if (!st || (st.status !== 'downloading' && st.status !== 'ready')) return null
  const ready = st.status === 'ready'
  return (
    <div className="row update-banner" role="status">
      <span>{ready ? 'PrismTB ' + (st.next || 'update') + ' is ready.' : 'New version ' + (st.next || '') + ' downloading (' + st.percent + '%)...'}</span>
      {ready && <button className="seg-btn" onClick={() => window.prism.update.install()}>Restart to update</button>}
    </div>
  )
}

function UpdateRow() {
  const st = useUpdate()
  if (!st) return null
  const text = {
    unsupported: 'Version ' + st.version + '. Updates are for the installed (Setup) version.',
    idle: 'Version ' + st.version,
    current: 'Version ' + st.version + '. You are up to date.',
    checking: 'Checking for updates...',
    downloading: 'Downloading ' + (st.next || 'update') + ' (' + st.percent + '%)...',
    ready: (st.next || 'An update') + ' is ready.',
    error: 'Could not check for updates.' + (st.error ? ' ' + st.error : ''),
  }[st.status] || 'Version ' + st.version
  return (
    <>
      <div className="row">
        <span>Updates</span>
        {st.status === 'ready'
          ? <button className="seg-btn" onClick={() => window.prism.update.install()}>Restart to update</button>
          : st.status !== 'unsupported' && <button className="seg-btn" disabled={st.status === 'checking' || st.status === 'downloading'} onClick={() => window.prism.update.check()}>Check now</button>}
      </div>
      <small className="hint-line" data-update={st.status}>{text}</small>
    </>
  )
}

export default function SettingsPanel({ settings, update, onClose, onResetDock, pins = [], onPinApp, onUnpin, onMove, embedded = false, scene = 'default' }) {
  const gaming = scene === 'gaming'
  const accentKey = gaming ? 'gamingAccent' : 'accent' // in the Gaming scene the swatches colour the neon look
  const accent = (gaming ? settings.gamingAccent || '#39ff88' : settings.accent) || ''
  const swatches = gaming ? NEON : ACCENTS
  const [wheel, setWheel] = useState(false)
  const root = useRef(null)
  usePanelIn(root)
  return (
    <div ref={root} className="panel settings" role="dialog" aria-label="PrismTB settings">
      <div className="row head">
        <b>{embedded ? 'Try the looks' : 'PrismTB settings'}</b>
        <button className="chip close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>

      {!embedded && window.prism && <UpdateBanner />}

      {!embedded && window.prism && (
        <div className="row off-row">
          <span>Not using it right now?</span>
          <button className="seg-btn danger" onClick={() => window.prism.quit()}>Turn off PrismTB</button>
        </div>
      )}
      {!embedded && window.prism && <small className="hint-line">Closes the bar and brings back the Windows taskbar. Open PrismTB again from the Start menu any time.</small>}
      {!embedded && window.prism && <small className="hint-line">If the taskbar ever disappears: press Ctrl+Alt+Shift+T. It brings back the Windows taskbar and closes PrismTB.</small>}

      <div className="group-title">Appearance</div>
      <div className="skin-grid" role="radiogroup" aria-label="Skin">
        {SKINS.map(([id, name]) => (
          <button key={id} type="button" role="radio" aria-checked={(settings.skin || 'none') === id} className={(settings.skin || 'none') === id ? 'on' : ''} onClick={() => update(id === 'none' ? { skin: id } : { skin: id, opacity: 100 })}>{name}</button>
        ))}
      </div>
      {settings.skin && settings.skin !== 'none' && <small className="hint-line">A skin sets its own colors, so Theme and Accent come back with Default. Style, Opacity, Blur and Size all work with skins (a skin starts at 100% opacity).</small>}
      <Choice
        label="Theme" value={settings.theme}
        options={[['dark', 'Dark'], ['light', 'Light']]}
        onChange={(t) => update({ theme: t })}
      />
      <div className="row">
        <span>{gaming ? 'Gaming accent' : 'Accent'}</span>
        <div className="swatches">
          {swatches.map((c) => (
            <button
              key={c} aria-label={`Accent ${c}`} className={accent.toLowerCase() === c ? 'on' : ''}
              style={{ background: c }} onClick={() => update({ [accentKey]: c })}
            />
          ))}
          <button type="button" className={'wheel-btn' + (wheel ? ' on' : '') + (swatches.includes(accent.toLowerCase()) ? '' : ' chosen')} aria-label="Pick any colour" aria-expanded={wheel} title="Color wheel" onClick={() => setWheel((w) => !w)} />
        </div>
      </div>
      {wheel && <ColorWheel value={accent || '#7cc4ff'} onChange={(hex) => update({ [accentKey]: hex })} label={gaming ? 'Gaming accent colour' : 'Accent colour'} />}
      {gaming && <small className="hint-line">This colours the Gaming scene's neon look. Your Default accent is unchanged.</small>}
      <Choice
        label="Style" value={settings.style}
        options={[['islands', 'Islands'], ['bar', 'Bar'], ['clear', 'Clear']]}
        onChange={(v) => update({ style: v })}
      />
      <Slider label="Glass opacity" value={settings.opacity} min={0} max={100} unit="%" onChange={(v) => update({ opacity: v })} />
      <Slider label="Glass blur" value={settings.blur} min={0} max={60} unit="px" onChange={(v) => update({ blur: v })} />
      <Choice
        label="Size" value={settings.uiScale}
        options={[[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large']]}
        onChange={(v) => update({ uiScale: v })}
      />

      <Choice label="Reduce motion" value={!!settings.reduceMotion} options={onOff} onChange={(v) => update({ reduceMotion: v })} />
      <small className="hint-line">Stops animations and the hover pop. Also on automatically if Windows animations are off.</small>

      {!embedded && (
        <>
      <div className="group-title">Left island</div>
      <Choice label="Weather" value={!!settings.showWeather} options={onOff} onChange={(v) => update({ showWeather: v })} />
      <Choice label="CPU / RAM" value={!!settings.showSystem} options={onOff} onChange={(v) => update({ showSystem: v })} />
      <Choice label="Now playing" value={!!settings.showMusic} options={onOff} onChange={(v) => update({ showMusic: v })} />
      <CityPicker settings={settings} update={update} />

      <div className="group-title">Right island</div>
      <Choice label="Pet, scene and mic buttons" value={settings.showExtras !== false} options={onOff} onChange={(v) => update({ showExtras: v })} />

      <div className="group-title">Dock</div>
      <DockEditor pins={pins} onAdd={onPinApp} onRemove={onUnpin} onMove={onMove} onReset={onResetDock} />
      <small className="hint-line">Pick the apps you want here; they show with their real icons. You can also right-click an app on the dock.</small>

      <div className="group-title">Updates</div>
      <UpdateRow />

      <div className="group-title">Microphone</div>
      <ShortcutField label="Microphone mute shortcut" value={settings.micKey} onChange={(c) => update({ micKey: c })} />
      <MicKeyStatus micKey={settings.micKey} />

      <div className="group-title">Scenes</div>
      <ShortcutField label="Scene switch shortcut" value={settings.sceneKey} onChange={(c) => update({ sceneKey: c })} />
      <SceneKeyStatus sceneKey={settings.sceneKey} />

      <div className="group-title">Discord</div>
      <ShortcutField label="Mute shortcut" value={settings.discordKeys?.mute} onChange={(c) => update({ discordKeys: { ...(settings.discordKeys || {}), mute: c } })} />
      <ShortcutField label="Deafen shortcut" value={settings.discordKeys?.deafen} onChange={(c) => update({ discordKeys: { ...(settings.discordKeys || {}), deafen: c } })} />
      <small className="hint-line">In Discord, open Settings, Keybinds, and add "Toggle Mute" and "Toggle Deafen" using these same keys. Then Discord's hover card gets Mute and Deafen buttons.</small>

      <div className="group-title">System</div>
      <Choice label="Start with Windows" value={!!settings.startAtLogin} options={onOff} onChange={(v) => update({ startAtLogin: v })} />
      <Choice label="Hide over full-screen apps" value={!!settings.hideInFullscreen} options={onOff} onChange={(v) => update({ hideInFullscreen: v })} />
      <Choice label="Windows key opens PrismTB" value={settings.winStart !== false} options={onOff} onChange={(v) => update({ winStart: v })} />
      <Choice label="Show bar on" value={settings.bars || 'all'} options={[['all', 'All monitors'], ['primary', 'Main only']]} onChange={(v) => update({ bars: v })} />
      <Choice label="Reserve screen space" value={!!settings.reserveSpace} options={onOff} onChange={(v) => update({ reserveSpace: v })} />
      <Choice label="Hide Windows taskbar" value={!!settings.hideTaskbar} options={onOff} onChange={(v) => update({ hideTaskbar: v })} />

      <div className="row foot">
        <small>Hiding turns on Windows' own taskbar auto-hide and is undone when PrismTB quits.</small>
        <small>City suggestions and weather use Open-Meteo; only the text you type is sent.</small>
      </div>
        </>
      )}
    </div>
  )
}
