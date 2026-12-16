import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SYS, APPS, buildDock, defaultPins, customPinId, exeName } from './data.js'
import { useIntro, useEscape, useButtonFeel, useQuiet } from './motion.js'
import { applyLook } from './theme.js'
import { useLive, useSettings, useWeather, useTray, useTimers, useScene, useGameStats, useGameSession, useClip } from './hooks.js'
import { sceneLook, DEFAULT_WORK_PICKS, SCENES } from './scenes.js'
import { ScenePanel, WorkPicker, WorkPanel, GamesPanel } from './components/Scenes.jsx'
import PetLayer from './components/PetLayer.jsx'
import PetPanel from './components/PetPanel.jsx'
import { findPet, petNameOf, DEFAULT_PET } from './pets/data.js'
import Dock from './components/Dock.jsx'
import LeftIsland from './components/LeftIsland.jsx'
import RightIsland from './components/RightIsland.jsx'
import SettingsPanel from './components/SettingsPanel.jsx'
import Launcher from './components/Launcher.jsx'
import { QuickPanel, CalendarPanel } from './components/TrayPanels.jsx'
import { comboText } from './components/SettingsPanel.jsx'

// Embedded mode (the website): settings are owned by the host page, and demo data stands in for the live system.
//   settings / onSettings: controlled look. demo: { stats, np, weather }.
//   scoped: this bar owns its look (variables on its own wrapper) so several bars can sit on one page.
//   intro: play the rise-in animation. forcePanel / forceHover / forceMenu: hold a panel, a hover preview or a
//   right-click menu open (demos). demoHover: { id, delay, duration } shows a hover preview by itself once.
//   showcase: { scene, pet, petName, opening, paused, gaming, session, micMuted }: lets the website film show a scene, a pet, the muted
//   microphone and the Gaming readings without any of the real system behind them.
export default function App({ embedded = false, settings: extSettings, onSettings, demo, scoped = false, intro = true, forcePanel, forceHover, forceMenu, forceQuery, demoHover, showcase } = {}) {
  const rootRef = useRef(null)
  const [ownSettings, ownUpdate] = useSettings()
  const base = extSettings ?? ownSettings
  const sceneOn = !embedded && !!window.prism // scenes belong to the real bar, not the website demo
  const [ownScene, setScene] = useScene(sceneOn)
  const scene = showcase && showcase.scene ? showcase.scene : ownScene
  const settings = useMemo(() => ({ ...base, ...sceneLook(scene, base) }), [base, scene]) // what the bar shows: your setup with the scene laid over it
  const update = extSettings ? onSettings : ownUpdate
  const live = useLive()
  const wins = live.wins
  const stats = demo?.stats ?? live.stats
  const np = demo?.np ?? live.np
  const liveWeather = useWeather(settings.showWeather ? settings.city : '', settings.cityLat, settings.cityLon)
  const weather = demo?.weather ?? liveWeather
  const [demoActive, setDemoActive] = useState(null) // embedded: clicking an app lights it up
  const [panel, setPanel] = useState(forcePanel ?? null) // 'settings' | 'start' | 'search' | 'quick' | 'calendar' | 'scenes' | 'workpick' | 'work' | 'games' | 'pets' | null
  useEffect(() => { if (forcePanel !== undefined) setPanel(forcePanel) }, [forcePanel])
  const closePanel = useCallback(() => setPanel(null), [])
  useIntro(intro)
  useButtonFeel()
  useQuiet(!embedded)
  useEscape(closePanel)
  const toggle = (name) => setPanel((p) => (p === name ? null : name))
  const { tray: realTray, setVolume, setMute, setMicMute } = useTray(panel)
  const tray = showcase && 'micMuted' in showcase ? { ...realTray, audio: { ...realTray.audio, micMuted: !!showcase.micMuted } } : realTray
  const clock = useTimers()
  const gameStats = useGameStats(scene === 'gaming')
  const clip = useClip(scene === 'work')
  const [typed, setTyped] = useState('') // what was typed right after the Windows key, before the search box had focus
  const session = useGameSession(scene === 'gaming')
  // Entering Work asks what you want in front of you; leaving a scene closes that scene's panels.
  useEffect(() => {
    setPanel((p) => (scene === 'work' ? 'workpick' : p === 'work' || p === 'workpick' || p === 'games' ? null : p))
  }, [scene])
  const pickScene = (id) => { setScene(id); if (id === scene) setPanel(id === 'work' ? 'workpick' : null); else say(SCENES.find((s) => s.id === id).name + ' scene') }

  // Click outside (window loses focus) closes any open panel.
  useEffect(() => (panel ? window.prism?.onBlur(closePanel) : undefined), [panel, closePanel])
  useEffect(() => (embedded ? undefined : window.prism?.onOpenSettings(() => setPanel('settings'))), [embedded])
  useEffect(() => (embedded ? undefined : window.prism?.onOpenStart?.(() => { (window.prism.startReady?.() || Promise.resolve('')).then((t) => { setTyped(t || ''); setPanel((p) => (p === 'start' ? null : 'start')) }) })), [embedded]) // the Windows key
  useEffect(() => (embedded ? undefined : window.prism?.onToast?.((t) => say(t))), [embedded]) // messages from the main process ("Added ... to your games")

  useLayoutEffect(() => {
    applyLook(settings, { zoom: !embedded, target: scoped ? rootRef.current : undefined })
    if (!window.prism && !embedded) document.body.classList.add('web')
  }, [settings.theme, settings.accent, settings.style, settings.opacity, settings.blur, settings.uiScale, settings.reduceMotion, settings.skin])
  const petId = base.pet === 'off' ? null : findPet(base.pet) ? base.pet : DEFAULT_PET // the prism is the default pet
  const workPicks = { ...DEFAULT_WORK_PICKS, ...(base.workPicks || {}) }

  // Click-through: only capture the mouse while over an interactive surface.
  useEffect(() => {
    if (!window.prism) return
    // Only tell the main process when the answer changes: mouse-move fires hundreds of times a second.
    let ignoring = null
    const onMove = (e) => {
      const want = !e.target.closest('.island, .panel, .strip')
      if (want !== ignoring) { ignoring = want; window.prism.setIgnoreMouse(want) }
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  // Embedded: the host page can open a panel ('start', 'quick'...) and a click elsewhere closes it.
  useEffect(() => {
    if (!embedded || scoped) return
    const open = (e) => setPanel(e.detail || null)
    const away = (e) => { if (!e.target.closest('.panel, .island, [data-keep-panel]')) setPanel(null) }
    window.addEventListener('prismtb:panel', open)
    document.addEventListener('mousedown', away)
    return () => { window.removeEventListener('prismtb:panel', open); document.removeEventListener('mousedown', away) }
  }, [embedded, scoped])

  // The page's main bar shows its own hover preview once, a few seconds after load, until the visitor goes near it.
  const [autoHover, setAutoHover] = useState(null)
  useEffect(() => {
    if (!demoHover) return
    const on = setTimeout(() => setAutoHover(demoHover.id), demoHover.delay)
    const off = setTimeout(() => setAutoHover(null), demoHover.delay + demoHover.duration)
    const stop = (e) => { if (e.target.closest && e.target.closest('.island')) { clearTimeout(on); clearTimeout(off); setAutoHover(null) } }
    document.addEventListener('pointerover', stop)
    return () => { clearTimeout(on); clearTimeout(off); document.removeEventListener('pointerover', stop) }
  }, [])

  const pins = useMemo(() => (Array.isArray(settings.pins) ? settings.pins : defaultPins()), [settings.pins])
  const activeId = embedded && demoActive != null ? demoActive : (embedded && demo?.activeId != null ? demo.activeId : wins.activeId)
  const dock = useMemo(() => buildDock(wins.windows, activeId, pins), [wins, pins, activeId])

  // Short confirmation near the dock ("Pinned Spotify").
  const [toast, setToast] = useState(null)
  const say = (text) => { setToast(text); clearTimeout(say.t); say.t = setTimeout(() => setToast(null), 2600) }

  const pinEntry = (entry) => {
    if (pins.some((p) => p.id === entry.id)) return say(entry.label + ' is already on the dock')
    // A generic built-in tile (Browser, Music...) that covers this app is swapped for the app itself, in the same spot.
    const dup = APPS.find((b) => pins.some((p) => p.builtin && p.id === b.id) && entry.exe && b.match.test(exeName(entry.exe)))
    if (dup) {
      update({ pins: pins.map((p) => (p.builtin && p.id === dup.id ? entry : p)) })
      return say(entry.label + ' replaced ' + dup.label)
    }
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
    if (embedded) { setDemoActive(app.windows?.[0]?.id ?? null); return }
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

  const content = (
    <>
      <div className="strip" />
      {sceneOn && petId && <PetLayer petId={petId} name={petNameOf(base.petNames, petId)} still={!!settings.reduceMotion} />}
      {embedded && showcase && showcase.pet && <PetLayer key={showcase.pet} petId={showcase.pet} name={showcase.petName || ''} opening={showcase.opening} paused={!!showcase.paused} still={!!settings.reduceMotion} />}
      <LeftIsland stats={stats} np={np} weather={weather} hasCity={!!settings.city} onSetup={() => setPanel('settings')} show={settings} gaming={scene === 'gaming' ? (showcase && showcase.gaming) || gameStats : null} />
      <Dock sys={SYS} dock={dock} onApp={onApp} onSys={onSys} onPin={onPin} onUnpin={onUnpin} onMove={onMove} hoverId={forceHover ?? autoHover} menuId={forceMenu ?? null} discord={embedded ? null : { keys: settings.discordKeys, onSetup: () => setPanel('settings') }} />
      <RightIsland tray={tray} panel={panel} onPanel={toggle} onSettings={() => toggle('settings')} timers={clock.timers} timerDone={clock.done} onCancelTimer={clock.cancel} onDismissTimer={clock.dismiss} onMic={() => setMicMute(!tray.audio.micMuted)} micHint={comboText(settings.micKey)} scene={sceneOn || showcase ? scene : null} session={(showcase && showcase.session) || session} showExtras={settings.showExtras !== false} onPets={() => toggle('pets')} />
      {panel === 'settings' && <SettingsPanel embedded={embedded} scene={scene} settings={base} update={update} onClose={closePanel} pins={pins} onPinApp={onPinApp} onUnpin={onUnpin} onMove={onMove} onResetDock={() => { update({ pins: null }); say('Dock reset to defaults') }} />}
      {panel === 'scenes' && <ScenePanel scene={scene} onPick={(id) => { pickScene(id); if (id === scene || id !== 'work') setPanel(null) }} keyText={comboText(base.sceneKey)} />}
      {panel === 'pets' && <PetPanel pet={base.pet === 'off' ? 'off' : petId || DEFAULT_PET} names={base.petNames || {}} onPick={(id) => update({ pet: id })} onName={(id, n) => update({ petNames: { ...(base.petNames || {}), [id]: n } })} />}
      {panel === 'workpick' && <WorkPicker picks={workPicks} onStart={(p) => { update({ workPicks: p }); setPanel('work') }} />}
      {panel === 'work' && <WorkPanel picks={workPicks} notes={base.workNotes || ''} onNotes={(t) => update({ workNotes: t })} windows={wins.windows} activeId={wins.activeId} clip={clip} onSay={say} />}
      {panel === 'games' && <GamesPanel onClose={closePanel} />}
      {panel === 'quick' && <QuickPanel tray={tray} setVolume={setVolume} setMute={setMute} />}
      {panel === 'calendar' && <CalendarPanel />}
      {(panel === 'start' || panel === 'search') && <Launcher key={panel + (forceQuery || typed)} embedded={embedded} mode={panel} onClose={closePanel} onPin={onPinApp} initialQuery={forceQuery || typed} />}
      {toast && <div className="toast panel" role="status">{toast}</div>}
    </>
  )
  return scoped ? <div ref={rootRef} className="bar-scope">{content}</div> : content
}
