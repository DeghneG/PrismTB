import { useCallback, useEffect, useMemo, useState } from 'react'
import { SYS, buildDock } from './data.js'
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
  }, [settings.theme, settings.accent, settings.style, settings.opacity, settings.blur, settings.uiScale])

  // Click-through: only capture the mouse while over an interactive surface.
  useEffect(() => {
    if (!window.prism) return
    const onMove = (e) => window.prism.setIgnoreMouse(!e.target.closest('.island, .panel, .strip'))
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const dock = useMemo(() => buildDock(wins.windows, wins.activeId), [wins])

  const onApp = (app) => {
    if (app.running) {
      // Focus the first window; if one is already active, cycle to the next.
      const ws = app.windows
      const i = ws.findIndex((w) => w.id === wins.activeId)
      window.prism?.focus(ws[(i + 1) % ws.length].id)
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
      <Dock sys={SYS} dock={dock} onApp={onApp} onSys={onSys} onSettings={() => setPanel('settings')} />
      <RightIsland tray={tray} panel={panel} onPanel={toggle} onSettings={() => toggle('settings')} />
      {panel === 'settings' && <SettingsPanel settings={settings} update={update} onClose={closePanel} />}
      {panel === 'quick' && <QuickPanel tray={tray} setVolume={setVolume} setMute={setMute} />}
      {panel === 'calendar' && <CalendarPanel />}
      {(panel === 'start' || panel === 'search') && <Launcher key={panel} mode={panel} onClose={closePanel} />}
    </>
  )
}
