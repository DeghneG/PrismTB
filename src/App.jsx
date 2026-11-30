import { useCallback, useEffect, useMemo, useState } from 'react'
import { SYS, APPS, buildDock, defaultPins, customPinId, exeName } from './data.js'
import { useIntro, useEscape } from './motion.js'
import { applyLook } from './theme.js'
import { useLive, useSettings, useWeather, useTray } from './hooks.js'
import Dock from './components/Dock.jsx'
import LeftIsland from './components/LeftIsland.jsx'
import RightIsland from './components/RightIsland.jsx'
import SettingsPanel from './components/SettingsPanel.jsx'
import Launcher from './components/Launcher.jsx'
import { QuickPanel, CalendarPanel } from './components/TrayPanels.jsx'

export default function App() {
  const [settings, update] = useSettings()
  const { stats, wins, np } = useLive()
  const weather = useWeather(settings.showWeather ? settings.city : '', settings.cityLat, settings.cityLon)
  const [panel, setPanel] = useState(null) // 'settings' | 'start' | 'search' | 'quick' | 'calendar' | null
  const closePanel = useCallback(() => setPanel(null), [])
  useIntro()
  useEscape(closePanel)
  const toggle = (name) => setPanel((p) => (p === name ? null : name))
  const { tray, setVolume, setMute } = useTray(panel)

  // Click outside (window loses focus) closes any open panel.
  useEffect(() => (panel ? window.prism?.onBlur(closePanel) : undefined), [panel, closePanel])

  useEffect(() => {
    applyLook(settings)
    if (!window.prism) document.body.classList.add('web')
  }, [settings.theme, settings.accent, settings.style, settings.opacity, settings.blur, settings.uiScale, settings.reduceMotion])

  // Click-through: only capture the mouse while over an interactive surface.
  useEffect(() => {
    if (!window.prism) return
    const onMove = (e) => window.prism.setIgnoreMouse(!e.target.closest('.island, .panel, .strip'))
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const pins = useMemo(() => (Array.isArray(settings.pins) ? settings.pins : defaultPins()), [settings.pins])
  const dock = useMemo(() => buildDock(wins.windows, wins.activeId, pins), [wins, pins])

  // Short confirmation near the dock ("Pinned Spotify").
  const [toast, setToast] = useState(null)
  const say = (text) => { setToast(text); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2600) }

  const pinEntry = (entry) => {
    if (pins.some((p) => p.id === entry.id)) return say(entry.label + ' is already on the dock')
    // A built-in tile (Browser, Code...) already covers apps it recognizes, so don't add a duplicate.
    const dup = APPS.find((b) => pins.some((p) => p.builtin && p.id === b.id) && entry.exe && b.match.test(exeName(entry.exe)))
    if (dup) return say(entry.label + ' is already on the dock as ' + dup.label)
    update({ pins: [...pins, entry] })
    say('Pinned ' + entry.label)
  }
  const onPin = (item) => pinEntry({ id: customPinId(item.exe), label: item.label, exe: item.exe })
  const onPinApp = async (app) => { // from the Start menu: resolve the shortcut to its real program
    const r = await window.prism?.resolveApp(app.path)
    const exe = r && r.target
    pinEntry({ id: customPinId(exe || app.path), label: app.name, exe: exe || null, lnk: app.path })
  }
  const onUnpin = (item) => { update({ pins: pins.filter((p) => p.id !== item.id) }); say('Unpinned ' + item.label) }
  const onMove = (item, dir) => {
    const i = pins.findIndex((p) => p.id === item.id), j = i + dir
    if (i < 0 || j < 0 || j >= pins.length) return
    const next = pins.slice(); [next[i], next[j]] = [next[j], next[i]]
    update({ pins: next })
  }


  const onApp = (app) => {
    if (app.running) {
      // Focus the first window; if one is already active, cycle to the next.
      const ws = app.windows
      const i = ws.findIndex((w) => w.id === wins.activeId)
      window.prism?.focus(ws[(i + 1) % ws.length].id)
    } else if (app.custom) {
      window.prism?.launchPin(app.id)
    } else if (!app.extra) {
      window.prism?.launch(app.id)
    }
  }
  const onSys = (item) => {
    if (item.id === 'start' || item.id === 'search') setPanel((p) => (p === item.id ? null : item.id))
    else if (item.id === 'widgets') setPanel((p) => (p === 'settings' ? null : 'settings'))
    else window.prism?.launch(item.id)
  }

  return (
    <>
      <div className="strip" />
      <LeftIsland stats={stats} np={np} weather={weather} hasCity={!!settings.city} onSetup={() => setPanel('settings')} show={settings} />
      <Dock sys={SYS} dock={dock} onApp={onApp} onSys={onSys} onPin={onPin} onUnpin={onUnpin} onMove={onMove} />
      <RightIsland tray={tray} panel={panel} onPanel={toggle} onSettings={() => toggle('settings')} />
      {panel === 'settings' && <SettingsPanel settings={settings} update={update} onClose={closePanel} onResetDock={() => { update({ pins: null }); say('Dock reset to defaults') }} />}
      {panel === 'quick' && <QuickPanel tray={tray} setVolume={setVolume} setMute={setMute} />}
      {panel === 'calendar' && <CalendarPanel />}
      {(panel === 'start' || panel === 'search') && <Launcher key={panel} mode={panel} onClose={closePanel} onPin={onPinApp} />}
      {toast && <div className="toast panel" role="status">{toast}</div>}
    </>
  )
}
