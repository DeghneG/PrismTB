import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import Stage from './Stage.jsx'
import { PrismMark } from './icons.jsx'
import { SITE } from './site.config.js'
import Monitor from './Monitor.jsx'
import './film.css'

gsap.registerPlugin(SplitText)

// A 47-second commercial played live in the page: the real PrismTB bar on a sample desktop, shot with a moving
// camera, big text supers, letterbox subtitles, a recorded voice (Kokoro, Apache 2.0) and a beat synthesized in the
// browser. One GSAP master timeline is the clock (t, in seconds); GSAP also tweens the camera, text and cuts; cuts land on the beat (120 BPM, so every 0.5 s).
// The newer features (search commands, the microphone and mixer, scenes, pets) are shown through the bar's `showcase` props,
// which stand in for the real system on this page.

const BEAT = 0.5
const SCENES = [
  { id: 'open', dur: 2 },
  { id: 'intro', dur: 3.5, say: 'Meet PrismTB. Your taskbar, in glass.' },
  { id: 'bar', dur: 4.5, say: 'Weather and music on the left. Apps in the middle. Clock on the right.' },
  { id: 'hover', dur: 4.5, say: 'Hover for live previews. Click to jump.' },
  { id: 'start', dur: 2.5, say: 'Its own Start menu.' },
  { id: 'search', dur: 4.5, say: 'Search sets timers, and converts units and currency.' },
  { id: 'dock', dur: 3, say: 'Your apps. Real icons.' },
  { id: 'mic', dur: 4.5, say: 'Mute your mic from the bar, or with a hotkey. Mix every app.' },
  { id: 'scenes', dur: 5.5, say: 'Switch scenes. Gaming brings neon, PC stats, and your games.' },
  { id: 'pets', dur: 4, say: 'Even a pet. Pick one, and give it a name.' },
  { id: 'looks', dur: 4, say: 'Styles and skins. Make it yours.' },
  { id: 'outro', dur: 4, say: 'Free for Windows. Get PrismTB.' },
]
const STARTS = SCENES.reduce((a, s, i) => (a.push(i ? a[i - 1] + SCENES[i - 1].dur : 0), a), [])
const TOTAL = SCENES.reduce((n, s) => n + s.dur, 0) // 46.5 s = 93 beats
const at = (id) => STARTS[SCENES.findIndex((s) => s.id === id)]
const END_BEAT = at('outro') / BEAT // the kick drops out and the end card begins here

// The pets shown in the pets scene: [time in scene, pet, first move, name]
const PET_CUTS = [[0, 'bully', 'run', 'Rocky'], [1.4, 'prism', 'roll', 'Prisma'], [2.7, 'snowman', 'walk', 'Frosty']]
const petCutAt = (lt) => PET_CUTS.filter((p) => p[0] <= lt).pop() || PET_CUTS[0]

// Looks the "looks" scene cuts through: [time in scene, style, skin, label]
const LOOKS = [
  [0, 'islands', 'none', 'Islands.'],
  [0.7, 'bar', 'none', 'Bar.'],
  [1.4, 'clear', 'none', 'Clear.'],
  [2.1, 'islands', 'camo', 'Camo.'],
  [2.8, 'islands', 'retro-8bit', 'Retro.'],
  [3.4, 'bar', 'christmas', 'Christmas.'],
]
const lookAt = (lt) => LOOKS.filter((l) => l[0] <= lt).pop() || LOOKS[0]

// Big text supers: [time in scene, text]. The last one whose time has passed is on screen.
const SUPERS = {
  open: [[0.1, 'Your taskbar.'], [0.8, 'Rebuilt.'], [1.35, 'In glass.']],
  intro: [[0.6, 'Meet PrismTB.']],
  bar: [[0.2, 'Weather. CPU. Music.'], [1.5, 'Your apps.'], [2.7, 'Clock & tray.'], [3.7, 'All in reach.']],
  hover: [[0.2, 'Hover.'], [1.1, 'Live previews.'], [3.0, 'Click to jump.']],
  start: [[0.2, 'Its own Start.']],
  dock: [[0.2, 'Your dock.'], [1.2, 'Real icons.']],
  search: [[0.2, 'Search does more.'], [1.0, 'Timers.'], [2.3, 'Units. Currency.']],
  mic: [[0.2, 'Mute your mic.'], [1.5, 'Mix every app.']],
  scenes: [[0.2, 'Scenes.'], [1.1, 'Gaming.'], [3.1, 'Your games.']],
  pets: PET_CUTS.map((p) => [p[0] + 0.1, 'Meet ' + p[3] + '.']),
  looks: LOOKS.map((l) => [l[0], l[3]]),
}
const superAt = (id, lt) => { const list = SUPERS[id]; if (!list) return null; const i = list.filter((s) => s[0] <= lt).length - 1; return i < 0 ? null : { i, text: list[i][1] } }

// The camera: [time in scene, selector or null for the wide shot, zoom, which match ('last'), mark].
// mark: the motion graphics draw an outline round the subject and a line from the text super down to it.
const CAMERA = {
  intro: [[0, '.island.dock', 1.5], [0.35, null, 1]],
  bar: [[0, '.island.side.left', 1.7, 0, 1], [1.15, '.island.dock', 1.55, 0, 1], [2.2, '.island.side.right', 1.7, 'last', 1], [3.2, null, 1]],
  hover: [[0, '[data-app="browser"]', 1.45], [0.9, '.slot.force-hover .preview', 1.4, 0, 1], [3.3, null, 1]],
  start: [[0, '[data-app="start"]', 1.45], [0.7, '.launcher', 1.2, 0, 1], [1.8, null, 1]], // .launcher, not .panel: every dock icon's hidden preview card is a .panel too
  dock: [[0, '[data-app="code"]', 1.6], [0.8, '.ctx', 1.5, 0, 1], [2.1, null, 1]],
  search: [[0, '[data-app="search"]', 1.45], [0.7, '.launcher', 1.25, 0, 1], [3.8, null, 1]],
  mic: [[0, '.chip.mic', 1.9, 0, 1], [1.4, '.quick', 1.35, 0, 1], [3.8, null, 1]],
  scenes: [[0, '.scene-btn', 1.8, 0, 1], [1.3, '.island.side.left', 1.7, 0, 1], [2.5, null, 1], [3.1, '.games-panel', 1.4, 0, 1], [5, null, 1]],
  pets: [[0, '.island.dock', 1.85], [3.6, null, 1]],
  looks: [[0, null, 1]], // the whole bar, edge to edge, while the looks change
}

// Cursor targets: the last one whose time has passed. click: 'left' | 'right' ripples when it lands.
const CURSOR = {
  hover: [{ t: 0.1, sel: '[data-app="explorer"]' }, { t: 0.55, sel: '[data-app="browser"]' }, { t: 2.5, sel: '.slot.force-hover .preview .pv-main', click: 'left' }],
  start: [{ t: 0.05, sel: '[data-app="start"]', click: 'left' }],
  dock: [{ t: 0.05, sel: '[data-app="code"]', click: 'right' }],
  search: [{ t: 0.05, sel: '[data-app="search"]', click: 'left' }],
  mic: [{ t: 0.2, sel: '.chip.mic', click: 'left' }, { t: 1.0, sel: '.chip.tray', click: 'left' }, { t: 1.9, sel: '.quick .mx-row input' }],
  scenes: [{ t: 0.1, sel: '.scene-btn', click: 'left' }, { t: 0.6, sel: '.scene-opt:nth-of-type(2)', click: 'left' }, { t: 2.5, sel: '.games-btn', click: 'left' }],
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---- the music: a small synth, written here so there is no file and no license to worry about ----
function makeMusic(endBeat) {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  const ctx = new AC()
  const out = ctx.createDynamicsCompressor(); out.connect(ctx.destination)
  const music = ctx.createGain(); music.gain.value = 0.42; music.connect(out)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const env = (g, t0, peak, a, rel) => { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + rel) }
  const voice = (type, f, t0, peak, a, rel, filter) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f
    let n = o; if (filter) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = filter; o.connect(lp); n = lp }
    n.connect(g); g.connect(music); env(g, t0, peak, a, rel); o.start(t0); o.stop(t0 + a + rel + 0.05)
  }
  const kick = (t0) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.22)
    o.connect(g); g.connect(music); env(g, t0, 0.95, 0.004, 0.32); o.start(t0); o.stop(t0 + 0.4)
  }
  const hiss = (t0, peak, len, from, to) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise
    f.type = 'highpass'; f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + len)
    s.connect(f); f.connect(g); g.connect(music); env(g, t0, peak, Math.min(0.005, len / 2), len); s.start(t0); s.stop(t0 + len + 0.05)
  }
  // A minor, F, C, G: one chord per bar of 4 beats.
  const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 261.63, 329.63], [196, 246.94, 293.66]]
  const ROOTS = [55, 43.65, 65.41, 49]
  const DROP = 4, END = endBeat // beat numbers: the kick comes in with the reveal and leaves for the end card
  const beat = (b, t0) => {
    const bar = Math.floor(b / 4) % 4, inBar = b % 4
    if (inBar === 0) CHORDS[bar].forEach((f) => voice('triangle', f, t0, 0.07, 0.25, 1.9, 1800))
    if (b === 2) hiss(t0, 0.25, 1.0, 400, 9000) // riser into the drop
    if (b >= DROP && b < END) {
      kick(t0)
      hiss(t0 + BEAT / 2, 0.12, 0.05, 7000, 9000)
      voice('sawtooth', ROOTS[bar] * (inBar % 2 ? 2 : 1), t0, 0.22, 0.01, 0.34, 420)
      if (b === DROP) hiss(t0, 0.3, 1.4, 3000, 300) // crash
    }
    if (b === END) { hiss(t0, 0.25, 1.6, 3000, 300); ROOTS.slice(0, 1).forEach((r) => voice('sawtooth', r, t0, 0.25, 0.01, 1.8, 300)) }
  }
  return { ctx, music, beat }
}

const I = {
  play: <path d="M8 5v14l11-7z" fill="currentColor" stroke="none" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none" />,
  on: <><path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" fill="currentColor" stroke="none" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>,
  off: <><path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" fill="currentColor" stroke="none" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
}
const Ico = ({ n }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>

export default function Film({ look: baseLook, demo }) {
  const root = useRef(null)
  const view = useRef(null)
  const cam = useRef(null)
  const cursorEl = useRef(null)
  const superEl = useRef(null)
  const slamEl = useRef(null)
  const cardEl = useRef(null)
  const startT = reduced() ? at('bar') + 1 : 0
  const [t, setT] = useState(startT)
  const tRef = useRef(t); tRef.current = t
  const [inView, setInView] = useState(false)
  const [userPaused, setUserPaused] = useState(reduced())
  const [sound, setSound] = useState(false) // voice and music: off until the visitor turns them on (browsers block sound that starts by itself)
  const playing = inView && !userPaused
  const still = reduced()

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 })
    if (root.current) io.observe(root.current)
    return () => io.disconnect()
  }, [])

  // ---- the clock: one GSAP master timeline, a label per scene, looping forever ----
  // React only hears about the time ~20 times a second (enough for which panel is open, which look, which super);
  // everything that moves smoothly is tweened by GSAP directly.
  const master = useRef(null)
  useEffect(() => {
    let last = 0
    const tl = gsap.timeline({
      paused: true,
      repeat: -1,
      onUpdate: () => { const now = performance.now(); if (now - last > 50) { last = now; setT(tl.time()) } },
    })
    SCENES.forEach((sc, i) => tl.addLabel(sc.id, STARTS[i]))
    tl.set({}, {}, TOTAL) // the length of the film
    tl.time(startT)
    master.current = tl
    return () => tl.kill()
  }, [])
  // Every tween started for the current shot, so pause can hold all of them.
  const live = useRef(new Set())
  const track = (anim) => { live.current.add(anim); const done = anim.eventCallback('onComplete'); anim.eventCallback('onComplete', () => { live.current.delete(anim); if (done) done() }); if (!playingRef.current) anim.pause(); return anim }
  const playingRef = useRef(playing); playingRef.current = playing
  useEffect(() => {
    const tl = master.current
    if (!tl) return
    if (playing) { tl.play(); live.current.forEach((a) => a.play()) } else { tl.pause(); live.current.forEach((a) => a.pause()) }
  }, [playing])

  let idx = STARTS.findIndex((s, i) => t >= s && (i === STARTS.length - 1 || t < STARTS[i + 1]))
  if (idx < 0) idx = 0
  const scene = SCENES[idx]
  const lt = t - STARTS[idx]

  // ---- sound: the music follows the film clock beat by beat; the voice plays one line per scene ----
  const music = useRef(null)
  useEffect(() => {
    const m = music.current
    if (!sound || !playing) { if (m) m.ctx.suspend(); return }
    const mm = music.current || (music.current = makeMusic(END_BEAT))
    if (!mm) return
    mm.ctx.resume()
    const clock = () => (master.current ? master.current.time() : tRef.current)
    let anchor = mm.ctx.currentTime - clock() // audio time at which the film's t was 0
    let k = Math.ceil(clock() / BEAT)
    const id = setInterval(() => {
      const now = mm.ctx.currentTime, ft = clock()
      if (Math.abs(now - anchor - ft) > 0.25 && Math.abs(now - anchor - ft - TOTAL) > 0.25) { anchor = now - ft; k = Math.ceil(ft / BEAT) }
      while (anchor + k * BEAT < now + 0.2) {
        const when = anchor + k * BEAT
        if (when >= now - 0.02) mm.beat(k % (TOTAL / BEAT), when)
        k++
      }
    }, 40)
    return () => clearInterval(id)
  }, [sound, playing])
  useEffect(() => () => { if (music.current) music.current.ctx.close() }, [])

  const audio = useRef(null)
  const spoken = useRef(-1)
  useEffect(() => {
    const duck = (v) => { const m = music.current; if (m) m.music.gain.setTargetAtTime(v, m.ctx.currentTime, 0.08) }
    if (!sound) { if (audio.current) audio.current.pause(); spoken.current = -1; return }
    if (!playing) { if (audio.current) audio.current.pause(); return }
    if (spoken.current === idx) { if (audio.current && !audio.current.ended) audio.current.play().catch(() => {}); return }
    spoken.current = idx
    if (audio.current) audio.current.pause()
    audio.current = null
    if (!scene.say) { duck(0.42); return }
    const a = new Audio(import.meta.env.BASE_URL + 'voice/' + scene.id + '.wav')
    a.onplay = () => duck(0.16)
    a.onended = () => duck(0.42)
    audio.current = a
    a.play().catch(() => {})
  }, [sound, playing, idx, scene.id, scene.say])
  useEffect(() => () => { if (audio.current) audio.current.pause() }, [])

  // ---- what the sample desktop shows right now ----
  const lk = scene.id === 'looks' ? lookAt(lt) : null
  const filmLook = useMemo(() => {
    if (lk) return { ...baseLook, style: lk[1], skin: lk[2] }
    return { ...baseLook, style: 'islands', skin: 'none' }
  }, [baseLook, lk && lk[1], lk && lk[2]])
  const hover = scene.id === 'hover' && lt >= 1.0 && lt < 3.9 ? 'browser' : null
  const panel = scene.id === 'start' && lt >= 0.5 ? 'start'
    : scene.id === 'search' && lt >= 0.5 ? 'search'
      : scene.id === 'mic' && lt >= 1.3 ? 'quick'
        : scene.id === 'scenes' ? (lt < 0.55 ? null : lt < 1.0 ? 'scenes' : lt >= 3.0 ? 'games' : null)
          : null
  const query = scene.id === 'search' ? (lt < 2.2 ? 'timer 10m' : '5 mi in km') : undefined
  // what the bar's demo mode is told to show: the Gaming scene, the muted mic, the Gaming readings, a pet
  const pc = scene.id === 'pets' ? petCutAt(lt) : null
  const gamingNow = scene.id === 'scenes' && lt >= 1.0
  const micMuted = scene.id === 'mic' && lt >= 0.7
  const showcase = useMemo(() => {
    if (!gamingNow && !micMuted && !pc && scene.id !== 'scenes' && scene.id !== 'mic') return undefined
    const s = { paused: !playing }
    if (scene.id === 'scenes') { s.scene = gamingNow ? 'gaming' : 'default'; s.gaming = { gpu: 63, ping: 24 }; s.session = { game: { name: 'Skyfall Arena' }, since: Date.now() - 754000 } }
    if (scene.id === 'mic') s.micMuted = micMuted
    if (pc) { s.pet = pc[1]; s.opening = pc[2]; s.petName = pc[3] }
    return s
  }, [scene.id, gamingNow, micMuted, pc && pc[1], playing])
  const menu = scene.id === 'dock' && lt >= 0.6 ? 'code' : null

  // Positions inside the camera layer, whatever the camera is doing at the moment.
  // On the 3D monitor the whole film is scaled (and very slightly tilted) on screen, so every measurement is divided by
  // that on-screen scale too: k = how wide the picture shows on screen / how wide it is laid out.
  const screenK = () => { const v = view.current; return v && v.offsetWidth ? v.getBoundingClientRect().width / v.offsetWidth : 1 }
  const local = (el) => {
    const c = cam.current.getBoundingClientRect(), r = el.getBoundingClientRect()
    const s = (Number(gsap.getProperty(cam.current, 'scaleX')) || 1) * screenK()
    return { x: (r.left - c.left + r.width / 2) / s, y: (r.top - c.top + r.height / 2) / s }
  }
  const localBox = (el) => {
    const c = cam.current.getBoundingClientRect(), r = el.getBoundingClientRect()
    const s = (Number(gsap.getProperty(cam.current, 'scaleX')) || 1) * screenK()
    return { l: (r.left - c.left) / s, t: (r.top - c.top) / s, w: r.width / s, h: r.height / s }
  }
  const find = (sel, which) => { const els = cam.current.querySelectorAll(sel); return which === 'last' ? els[els.length - 1] : els[0] }

  // ---- camera: an expo move onto the subject, then it holds (sharp) until the next move ----
  const camSpec = CAMERA[scene.id]
  const camStep = camSpec ? camSpec.filter((c) => c[0] <= lt).length - 1 : -1
  const camAnim = useRef(null)
  const [mark, setMark] = useState(null)
  useLayoutEffect(() => {
    if (!cam.current || !view.current) return
    gsap.set(cam.current, { transformOrigin: '0 0' })
    const aim = (first) => {
      const c = camSpec && camStep >= 0 ? camSpec[camStep] : null
      const W = view.current.clientWidth, H = view.current.clientHeight
      let x, y, s
      if (!c || !c[1]) { s = c ? c[2] : 1; x = (W - W * s) / 2; y = (H - H * s) / 2 }
      else {
        const el = find(c[1], c[3])
        if (!el) return
        const p = local(el); s = c[2]
        const clamp = (v, lo) => Math.min(0, Math.max(lo, v))
        x = clamp(W / 2 - p.x * s, W - W * s); y = clamp(H / 2 - p.y * s, H - H * s)
        if (c[4]) { const b = localBox(el); setMark({ key: scene.id + camStep, x: x + b.l * s, y: y + b.t * s, w: b.w * s, h: b.h * s }) }
      }
      if (!c || !c[4]) setMark(null)
      if (camAnim.current) { camAnim.current.kill(); live.current.delete(camAnim.current) }
      if (still) { gsap.set(cam.current, { x, y, scale: s }); return }
      // The browser draws a moving layer once and stretches that picture, which looks soft when zoomed in.
      // So the layer is only "moving" during the move; when it lands it is drawn again, sharp, at the new zoom.
      const el = cam.current
      const tl = gsap.timeline({ onStart: () => { el.style.willChange = 'transform' }, onComplete: () => { el.style.willChange = 'auto' } })
      tl.to(el, { x, y, scale: s, duration: first ? 0.8 : 0.55, ease: first ? 'expo.inOut' : 'power3.inOut' })
      camAnim.current = track(tl)
    }
    aim(true)
    // once a hover card or menu has opened (they animate in), re-aim at its real size and place
    const a = setTimeout(() => aim(false), 260), b = setTimeout(() => aim(false), 700)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [scene.id, camStep])

  // ---- motion graphics: the line from the super to the subject, then the outline round it ----
  const mgEl = useRef(null)
  useLayoutEffect(() => {
    if (!mark || !mgEl.current) return
    const svg = mgEl.current, line = svg.querySelector('.mg-line'), dot = svg.querySelector('.mg-dot')
    const v = view.current.getBoundingClientRect(), k = screenK(), vw = view.current.offsetWidth
    const wipe = superEl.current && superEl.current.querySelector('.s-film-wipe')
    const w = wipe ? wipe.getBoundingClientRect() : null
    const x1 = w ? (w.right - v.left) / k + 8 : vw * 0.13, y1 = w ? (w.top - v.top) / k + w.height / k / 2 : vw * 0.12
    const tx = Math.max(x1 + 24, Math.min(mark.x + mark.w / 2, vw - 24)), ty = mark.y - 10
    line.setAttribute('d', `M${x1} ${y1} H${tx} V${ty}`)
    gsap.set(dot, { attr: { cx: tx, cy: ty } })
  }, [mark && mark.key, mark && Math.round(mark.x), mark && Math.round(mark.y), mark && Math.round(mark.w)])
  useLayoutEffect(() => {
    if (!mark || !mgEl.current) return
    const svg = mgEl.current, line = svg.querySelector('.mg-line'), box = svg.querySelector('.mg-box'), dot = svg.querySelector('.mg-dot')
    if (still) { gsap.set([line, box], { strokeDashoffset: 0 }); gsap.set(dot, { scale: 1 }); return }
    const tl = gsap.timeline({ delay: 0.15, defaults: { ease: 'power3.inOut' } })
    tl.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.4 })
      .fromTo(dot, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.25, ease: 'back.out(3)' }, '-=0.1')
      .fromTo(box, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: 'expo.out' }, '-=0.15')
    track(tl)
    return () => tl.kill()
  }, [mark && mark.key])

  // ---- the reveal: the desktop opens out of the black in a circle ----
  useLayoutEffect(() => {
    if (scene.id !== 'intro' || still || !cam.current) return
    const tw = gsap.fromTo(cam.current, { clipPath: 'circle(0% at 50% 62%)' }, { clipPath: 'circle(120% at 50% 62%)', duration: 1, ease: 'expo.inOut', clearProps: 'clipPath' })
    track(tw)
    return () => tw.kill()
  }, [scene.id])

  // ---- numbers count up when the camera first lands on the stats ----
  const filmDemo = useMemo(() => {
    if (!demo || !demo.stats || scene.id !== 'bar' || lt > 1.4) return demo
    const p = Math.min(1, Math.max(0, (lt - 0.3) / 1)), e = 1 - Math.pow(1 - p, 3)
    return { ...demo, stats: { ...demo.stats, cpu: Math.round(demo.stats.cpu * e), ram: Math.round(demo.stats.ram * e) } }
  }, [demo, scene.id, scene.id === 'bar' && lt <= 1.4 ? Math.round(lt * 20) : -1])

  // ---- cursor (lives inside the camera layer, so it zooms with the shot) ----
  const spec = CURSOR[scene.id]
  const step = spec ? spec.filter((s) => s.t <= lt).length - 1 : -1
  const [cursorOn, setCursorOn] = useState(false)
  useEffect(() => {
    if (!cam.current || step < 0 || !spec) { setCursorOn(false); return }
    const place = (first) => {
      const el = find(spec[step].sel)
      if (!el) return
      const p = local(el)
      if (first && !cursorOn) gsap.set(cursorEl.current, { x: p.x + 160, y: p.y + 120 })
      track(gsap.to(cursorEl.current, { x: p.x, y: p.y, duration: still ? 0 : 0.55, ease: 'power3.inOut', overwrite: 'auto' }))
      setCursorOn(true)
    }
    place(true)
    const id = setTimeout(() => place(false), 260)
    return () => clearTimeout(id)
  }, [scene.id, step])
  const click = spec && step >= 0 ? spec[step].click : null

  // ---- text: slams on black, supers that rise out of a mask, and the end card ----
  const sup = superAt(scene.id, lt)
  const supKey = sup ? scene.id + sup.i : ''
  useLayoutEffect(() => {
    if (still || !sup) return
    if (scene.id === 'open' && slamEl.current) {
      const tl = gsap.timeline()
      tl.fromTo(slamEl.current, { scale: 2.6, opacity: 0, filter: 'blur(14px)' }, { scale: 1, opacity: 1, filter: 'blur(0px)', duration: 0.42, ease: 'expo.out' })
        .fromTo(view.current, { x: -10 }, { x: 0, duration: 0.4, ease: 'elastic.out(1.2, 0.3)', clearProps: 'x' }, 0.12)
        .to(slamEl.current, { scale: 1.06, duration: 0.6, ease: 'none' })
      track(tl)
      return () => tl.kill()
    }
    if (!superEl.current) return
    const ctx = gsap.context(() => {
      const split = SplitText.create(superEl.current.querySelector('.s-film-super-t'), { type: 'words,chars', mask: 'words' })
      const tl = gsap.timeline()
      tl.from(split.chars, { yPercent: 115, rotate: 6, duration: 0.55, ease: 'expo.out', stagger: 0.018 })
        .from(superEl.current.querySelector('.s-film-wipe'), { scaleX: 0, duration: 0.5, ease: 'expo.out' }, 0.12)
      track(tl)
    }, superEl)
    return () => ctx.revert()
  }, [supKey])

  const ended = scene.id === 'outro'
  useLayoutEffect(() => {
    if (!ended || still || !cardEl.current) return
    const q = gsap.utils.selector(cardEl)
    const ctx = gsap.context(() => {
      const name = SplitText.create(q('h3')[0], { type: 'chars', mask: 'chars' })
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      tl.from(cardEl.current, { opacity: 0, duration: 0.35, ease: 'power1.out' })
        .from(q('.s-film-mark'), { scale: 0, rotate: -120, duration: 0.8, ease: 'back.out(1.8)' }, 0.05)
        .from(name.chars, { yPercent: 110, duration: 0.6, stagger: 0.04 }, 0.25)
        .from(q('p'), { y: 16, opacity: 0, duration: 0.5 }, 0.6)
        .from(q('.s-film-cta'), { scale: 0.5, opacity: 0, duration: 0.7, ease: 'elastic.out(1, 0.55)' }, 0.85)
        .from(q('.s-film-points li'), { y: 14, opacity: 0, duration: 0.45, stagger: 0.12 }, 1.3)
        .from(q('small'), { opacity: 0, duration: 0.5 }, 1.8)
      track(tl)
      // the shine on the button sweeps across, rests a moment, and sweeps again
      track(gsap.fromTo(q('.s-film-cta i'), { xPercent: -160, skewX: -20 }, { xPercent: 380, skewX: -20, duration: 0.85, ease: 'power2.inOut', delay: 1.5, repeat: -1, repeatDelay: 1.1 }))
    }, cardEl)
    return () => ctx.revert()
  }, [ended])

  const toggle = useCallback(() => setUserPaused((p) => !p), [])
  const progress = (t / TOTAL) * 100

  const [tone, setTone] = useState(() => { try { return localStorage.getItem('prismtb-monitor') === 'white' ? 'white' : 'black' } catch { return 'black' } })
  const pickTone = (v) => { setTone(v); try { localStorage.setItem('prismtb-monitor', v) } catch { /* not saved */ } }

  return (
    <div className="s-film" ref={root} role="region" aria-label={`A ${Math.round(TOTAL)}-second commercial for PrismTB`}>
      <div className="s-mon-tone" role="radiogroup" aria-label="Monitor colour">
        <span>See it on your monitor</span>
        {['black', 'white'].map((v) => (
          <button key={v} type="button" role="radio" aria-checked={tone === v} className={tone === v ? 'on' : ''} onClick={() => pickTone(v)}>
            <i className={'sw ' + v} aria-hidden="true" />{v === 'black' ? 'Black' : 'White'}
          </button>
        ))}
      </div>
      <Monitor tone={tone} active={inView} still={still}>
      <div className="s-film-frame" data-scene={scene.id}>
        <div className="s-film-box s-film-box-top" aria-hidden="true"><div className="s-film-bar"><i style={{ width: progress + '%' }} /></div></div>

        <div className="s-film-view" ref={view}>
          <div className="s-film-cam" ref={cam}>
            <Stage appKey="film" look={filmLook} demo={filmDemo} desk="a" wall="a" panel={panel} hover={hover} menu={menu} query={query} showcase={showcase} label="A sample desktop playing the PrismTB commercial" />
            <span ref={cursorEl} className={'s-film-cursor' + (cursorOn ? ' show' : '')} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 3l14 8-6 1.6L9.6 19z" fill="#fff" stroke="#0b1020" strokeWidth="1.4" strokeLinejoin="round" /></svg>
              {click && <i key={scene.id + step} className={'s-film-ripple ' + click} />}
            </span>
          </div>

          {/* one outline layer that stays in the page and is shown, moved or hidden (it can never pile up) */}
          <svg className="s-film-mg" ref={mgEl} aria-hidden="true" style={{ display: mark ? undefined : 'none' }}>
            <path className="mg-line" pathLength="1" />
            <circle className="mg-dot" r="4" />
            <rect className="mg-box" pathLength="1" x={mark ? mark.x - 6 : 0} y={mark ? mark.y - 6 : 0} width={mark ? mark.w + 12 : 0} height={mark ? mark.h + 12 : 0} rx="18" />
          </svg>

          {/* cold open: words slammed onto black */}
          {scene.id === 'open' && (
            <div className="s-film-open">
              {sup && <b key={sup.i} ref={slamEl} className={'s-film-slam' + (sup.i === SUPERS.open.length - 1 ? ' accent' : '')}>{sup.text}</b>}
            </div>
          )}

          {/* text supers over the picture */}
          {scene.id !== 'open' && !ended && sup && (
            <div className="s-film-super" key={supKey} ref={superEl} aria-hidden="true">
              <span className="s-film-super-t">{sup.text}</span>
              <i className="s-film-wipe" />
            </div>
          )}

          {/* end card */}
          {ended && (
            <div className="s-film-card" ref={cardEl}>
              <span className="s-film-mark" aria-hidden="true"><PrismMark /></span>
              <h3 aria-label="PrismTB">Prism<em>TB</em></h3>
              <p>Your taskbar, in glass.</p>
              <a className="s-film-cta" href="#download">{SITE.releasePublished ? 'Download free for Windows' : 'Get PrismTB'}<i aria-hidden="true" /></a>
              <ul className="s-film-points"><li>Updates itself</li><li>One click to turn off</li><li>Windows taskbar comes back</li></ul>
              <small>Free · source on GitHub · Windows 10 tested</small>
            </div>
          )}

          <div className="s-film-ctl">
            <button type="button" onClick={toggle} aria-label={userPaused ? 'Play the film' : 'Pause the film'} title={userPaused ? 'Play' : 'Pause'}><Ico n={userPaused ? 'play' : 'pause'} /></button>
            <button type="button" onClick={() => setSound((v) => !v)} aria-pressed={sound} aria-label={sound ? 'Turn the sound off' : 'Turn the sound on'} title={sound ? 'Sound on' : 'Sound off. Turn it on for the voice and music'} className={sound ? '' : 'attn'}><Ico n={sound ? 'on' : 'off'} /></button>
          </div>
        </div>

        {/* subtitles in the lower letterbox */}
        <div className="s-film-box s-film-box-bottom">
          {scene.say && <p className="s-film-sub" key={scene.id}>{scene.say}</p>}
        </div>
      </div>
      </Monitor>
    </div>
  )
}
