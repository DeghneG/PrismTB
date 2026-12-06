// How each pet behaves. A brain runs for as long as its pet is on the bar: it looks at where the bar is, picks something
// to do, does it with GSAP, and picks again. Nothing here touches the bar itself; the pets only move over it.
import gsap from 'gsap'
import { rand, pick, clamp, choose, swingLegs } from './engine.js'

const blink = (c, sel = '.p-eye') => {
  const e = c.qa(sel)
  if (e.length) c.loop(e, { scaleY: 0.1, transformOrigin: '50% 50%', duration: 0.08, yoyo: true, repeat: -1, repeatDelay: rand(2.6, 4.2) })
}
const breathe = (c, amp = 1.2, dur = 1.3) => c.loop(c.qa('.p-bob'), { y: -amp, duration: dur, ease: 'sine.inOut', yoyo: true, repeat: -1 })
const sway = (c, deg, dur) => { gsap.set(c.q('.p-body'), { transformOrigin: '50% 100%' }); return c.loop(c.q('.p-body'), { rotation: deg, startAt: { rotation: -deg }, duration: dur, ease: 'sine.inOut', yoyo: true, repeat: -1 }) }
const side = (g, x) => (x > g.maxX - 90 ? -1 : x < g.minX + 90 ? 1 : Math.random() < 0.5 ? -1 : 1) // turn back before a wall

// ---------- Prism: tumbles over its corners ----------
async function flipOnce(c, dir, floorY) {
  const body = c.q('.p-body'), face = c.q('.p-face')
  gsap.set(body, { svgOrigin: dir > 0 ? '76 68' : '4 68' })
  const dur = 0.62
  await Promise.all([
    c.to(body, { rotation: dir * 120, duration: dur, ease: 'power2.inOut' }),
    c.to(face, { rotation: -dir * 120, transformOrigin: '50% 50%', duration: dur, ease: 'power2.inOut' }), // the face stays the right way up
    (async () => { await c.to(c.el, { y: floorY - 3, duration: dur * 0.5, ease: 'power2.out' }); await c.to(c.el, { y: floorY, duration: dur * 0.5, ease: 'power2.in' }) })(),
  ])
  if (!c.alive()) return
  gsap.set(c.el, { x: c.x() + dir * c.w * 0.9 }) // a rolled triangle lands exactly one side further on
  gsap.set(body, { clearProps: 'all' }); gsap.set(face, { clearProps: 'all' })
}
export async function prism(c) {
  breathe(c, 1.4, 1.4); blink(c)
  c.loop(c.qa('.p-ray'), { opacity: 0.25, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut' })
  let last
  while (c.alive()) {
    const g = c.g(); c.land('dock')
    const a = c.still ? 'rest' : c.pick([['rest', 3], ['roll', 5]], last); last = a
    if (a === 'rest') { await c.wait(rand(2, 4.5)); continue }
    const dir = side(g, c.x()), n = Math.round(rand(1, 5))
    c.face(1) // the prism never turns around: it rolls
    for (let i = 0; i < n && c.alive(); i++) {
      const nx = c.x() + dir * c.w * 0.9
      if (nx < g.minX || nx > g.maxX) break
      await flipOnce(c, dir, g.floorY)
      await c.wait(0.08)
    }
  }
}

// ---------- American bully: playful ----------
export async function bully(c) {
  const legs = c.qa('.p-leg'), head = c.q('.p-head'), tail = c.q('.p-tail'), ears = c.qa('.p-ear'), body = c.q('.p-body')
  breathe(c, 1, 1.1); blink(c)
  gsap.set(tail, { svgOrigin: '24 38' }); gsap.set(head, { svgOrigin: '86 40' }); gsap.set(ears, { svgOrigin: '96 16' })
  const wag = c.loop(tail, { rotation: -14, startAt: { rotation: 14 }, duration: 0.28, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  const go = async (dist, speed, amp, dur) => {
    const g = c.g(), dir = side(g, c.x())
    const stop = c.still ? () => {} : swingLegs(c, legs, amp, dur)
    await c.move(c.x() + dir * dist, { speed })
    stop()
  }
  let last
  while (c.alive()) {
    c.land('dock'); wag.timeScale(1)
    const a = c.still ? 'rest' : c.pick([['rest', 2], ['trot', 3], ['run', 3], ['scratch', 2], ['sleep', 2]], last); last = a
    if (a === 'rest') { await c.wait(rand(1.5, 3.5)) }
    else if (a === 'trot') { await go(rand(120, 320), 55, 22, 0.2) }
    else if (a === 'run') {
      // zoomies: ears back, stretched out, a long dash that may turn round once
      const fl = c.loop(ears, { rotation: -22, duration: 0.09, yoyo: true, repeat: -1 })
      wag.timeScale(2)
      await go(rand(300, 650), 200, 38, 0.09)
      if (Math.random() < 0.5) await go(rand(200, 450), 200, 38, 0.09)
      fl.kill(); gsap.to(ears, { rotation: 0, duration: 0.2 })
      await c.to(c.q('.p-bob'), { scaleY: 0.94, duration: 0.12, yoyo: true, repeat: 1, transformOrigin: '50% 100%' }) // a little skid
    } else if (a === 'scratch') {
      // sits back, the hind leg comes up to the ear and scratches
      const hind = legs[1]
      gsap.set(hind, { svgOrigin: hind.dataset.ox + ' ' + hind.dataset.oy })
      await Promise.all([c.to(hind, { rotation: -68, duration: 0.28, ease: 'power2.out' }), c.to(head, { rotation: 12, duration: 0.28 }), c.to(body, { rotation: -3, transformOrigin: '30% 100%', duration: 0.28 })])
      for (let i = 0; i < 12 && c.alive(); i++) await c.to(hind, { rotation: i % 2 ? -58 : -78, duration: 0.07, ease: 'sine.inOut' })
      c.to(ears[0], { rotation: -18, duration: 0.1, yoyo: true, repeat: 3 })
      await Promise.all([c.to(hind, { rotation: 0, duration: 0.3 }), c.to(head, { rotation: 0, duration: 0.3 }), c.to(body, { rotation: 0, duration: 0.3 })])
      await c.wait(0.5)
    } else if (a === 'sleep') {
      // folds its legs, lowers its head, eyes shut, and the z's float up
      wag.timeScale(0.15)
      legs.forEach((l) => gsap.set(l, { svgOrigin: l.dataset.ox + ' ' + l.dataset.oy }))
      await Promise.all([c.to(legs, { scaleY: 0.3, duration: 0.6, ease: 'power2.inOut' }), c.to(body, { y: 15, duration: 0.6, ease: 'power2.inOut' }), c.to(head, { rotation: 16, duration: 0.6 }), c.to(c.q('.p-eyeopen'), { opacity: 0, duration: 0.3 }), c.to(c.q('.p-eyeclosed'), { opacity: 1, duration: 0.3 })])
      const zs = c.qa('.p-z').map((z, i) => c.loop(z, { y: -30, x: 8 + i * 4, opacity: 0.9, duration: 1.8, delay: i * 0.6, ease: 'sine.out', repeat: -1, startAt: { y: 0, x: 0, opacity: 0 } }))
      await c.wait(rand(4, 9))
      zs.forEach((z) => z.kill()); gsap.set(c.qa('.p-z'), { opacity: 0, x: 0, y: 0 })
      await Promise.all([c.to(c.q('.p-eyeopen'), { opacity: 1, duration: 0.2 }), c.to(c.q('.p-eyeclosed'), { opacity: 0, duration: 0.2 })])
      await Promise.all([c.to(legs, { scaleY: 1, duration: 0.5, ease: 'back.out(2)' }), c.to(body, { y: 0, duration: 0.5, ease: 'back.out(2)' }), c.to(head, { rotation: 0, duration: 0.4 })])
      await c.to(body, { scaleX: 1.07, duration: 0.35, yoyo: true, repeat: 1, transformOrigin: '50% 100%' }) // a stretch
    }
  }
}

// ---------- Ghosts: float through the icons ----------
export async function ghost(c) {
  c.loop(c.q('.p-bob'), { y: -3, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  blink(c)
  gsap.set(c.q('.p-body'), { transformOrigin: '50% 100%' })
  c.loop(c.q('.p-body'), { skewX: 5, startAt: { skewX: -5 }, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  gsap.set(c.el, { opacity: 0.66 }) // see-through, so the icons show right through it
  let last
  while (c.alive()) {
    const g = c.g()
    const lane = g.lane ? g.lane.top + (g.lane.height - c.h) / 2 : g.floorY
    c.track = 'dock'; gsap.set(c.el, { y: lane })
    const lo = g.minX, hi = g.maxX
    if (c.x() < lo || c.x() > hi) gsap.set(c.el, { x: clamp(c.x(), lo, hi) })
    const a = c.still ? 'idle' : c.pick([['idle', 3], ['drift', 6], ['phase', 2], ['boo', 1]], last); last = a
    if (a === 'idle') await c.wait(rand(2, 5))
    else if (a === 'drift') {
      const tx = clamp(rand(lo, hi), lo, hi)
      await c.move(Math.abs(tx - c.x()) < 60 ? clamp(c.x() + (Math.random() < 0.5 ? -1 : 1) * 120, lo, hi) : tx, { speed: 26, ease: 'sine.inOut' })
    } else if (a === 'phase') { // fades out and drifts back in somewhere else
      await c.to(c.el, { opacity: 0, duration: 0.7 })
      gsap.set(c.el, { x: rand(lo, hi) })
      await c.to(c.el, { opacity: 0.66, duration: 0.7 })
    } else { // boo!
      await c.to(c.tilt, { scale: 1.3, opacity: 1, transformOrigin: '50% 100%', duration: 0.15, ease: 'power2.out' })
      await c.to(c.tilt, { scale: 1, duration: 0.4, ease: 'elastic.out(1,.5)' })
    }
  }
}

// ---------- Walking limbs for the two little soldiers/invaders ----------
function limbs(c, amp, dur) { return swingLegs(c, [...c.qa('.p-leg'), ...c.qa('.p-arm')], amp, dur) }

// climb the side of an icon from the dock floor to its top, then stand on it
async function climbIcon(c) {
  const g = c.g()
  if (!g.dock || !g.slots.length) return false
  const s = pick(g.slots)
  const wallX = s.left - c.w + 7
  await c.goTrack('dock', wallX)
  if (!c.alive()) return false
  await c.move(wallX, { speed: 40 })
  c.face(1)
  const topY = s.top - c.h + 3
  const stop = swingLegs(c, c.qa('.p-leg').concat(c.qa('.p-arm')), 28, 0.22)
  await c.to(c.el, { y: topY, duration: Math.max(0.8, (c.y() - topY) / 22), ease: 'none' }) // hand over hand, slowly
  stop()
  await c.to(c.el, { x: s.left + (s.width - c.w) / 2, duration: 0.4, ease: 'power1.out' }) // steps onto the top
  c.track = 'icon'
  return s
}

// The soldier is nearly as tall as an icon, so standing on top of one would poke out of the bar. He tries instead: goes to
// the icon's edge, hauls himself up a little, slips back, and tries once more.
async function tryClimb(c) {
  const g = c.g()
  if (!g.dock || !g.slots.length) return false
  const s = pick(g.slots)
  await c.move(clamp(s.left - c.w + 7, g.minX, g.maxX), { speed: 40 })
  c.face(1)
  const y0 = g.floorY
  for (let n = 0; n < 2 && c.alive(); n++) {
    const stop = swingLegs(c, c.qa('.p-leg').concat(c.qa('.p-arm')), 30, 0.2)
    await c.to(c.el, { y: y0 - 6, duration: 1.3, ease: 'none' })
    stop()
    await c.to(c.el, { y: y0, duration: 0.25, ease: 'power2.in' }) // slips
    await c.to(c.q('.p-bob'), { scaleY: 0.88, duration: 0.1, yoyo: true, repeat: 1, transformOrigin: '50% 100%' })
  }
  return true
}

// ---------- Camo soldier: crawls, tries to climb icons, stands guard ----------
export async function camo(c) {
  breathe(c, 0.8, 1.2); blink(c)
  const arms = c.qa('.p-arm')
  arms.forEach((a) => gsap.set(a, { svgOrigin: a.dataset.ox + ' ' + a.dataset.oy }))
  let last
  while (c.alive()) {
    if (c.track === 'icon') await c.hop(clamp(c.x() + rand(-30, 30), c.g().minX, c.g().maxX), c.g().floorY, { h: 8 })
    c.land('dock')
    const a = c.still ? 'guard' : c.pick([['guard', 4], ['patrol', 3], ['crawl', 3], ['climb', 3]], last); last = a
    if (a === 'guard') {
      // eyes front, a salute, a look each way
      const front = arms[1]
      await c.to(front, { rotation: -150, duration: 0.3, ease: 'power2.out' })
      await c.wait(0.7)
      await c.to(front, { rotation: 0, duration: 0.25 })
      for (let i = 0; i < 3 && c.alive(); i++) { c.face(i % 2 ? 1 : -1); await c.wait(rand(0.8, 1.6)) }
      if (c.still) await c.wait(4)
    } else if (a === 'patrol') {
      const stop = limbs(c, 24, 0.24)
      const g = c.g()
      await c.move(c.x() + side(g, c.x()) * rand(80, 220), { speed: 42 })
      stop()
    } else if (a === 'crawl') {
      // down on the belly and shuffle forward in short bursts
      const body = c.q('.p-body')
      gsap.set(body, { svgOrigin: '50 110' })
      await c.to(body, { rotation: 82, duration: 0.4, ease: 'power2.inOut' })
      const g = c.g(), dir = side(g, c.x()), bursts = Math.round(rand(3, 6))
      c.face(dir < 0 ? -1 : 1)
      for (let i = 0; i < bursts && c.alive(); i++) {
        const stop = swingLegs(c, arms.concat(c.qa('.p-leg')), 20, 0.16)
        await c.move(c.x() + dir * rand(14, 26), { speed: 26 })
        stop(); await c.wait(0.18)
      }
      await c.to(body, { rotation: 0, duration: 0.4, ease: 'power2.inOut' })
      gsap.set(body, { clearProps: 'transform' })
    } else if (a === 'climb') {
      if (await tryClimb(c)) { await c.to(arms[1], { rotation: -150, duration: 0.3 }); await c.wait(0.6); await c.to(arms[1], { rotation: 0, duration: 0.25 }) } // a shrug and a salute
    }
  }
}

// ---------- 8-bit invader: walks, climbs, hangs from the top ----------
export async function pixel(c) {
  breathe(c, 0.6, 0.5); blink(c)
  const f1 = c.q('.p-f1'), f2 = c.q('.p-f2')
  // two leg frames that swap every beat, like a sprite
  const t1 = c.loop(f1, { opacity: 0, duration: 0.001, repeat: -1, yoyo: true, repeatDelay: 0.14, paused: true })
  const t2 = c.loop(f2, { opacity: 1, startAt: { opacity: 0 }, duration: 0.001, repeat: -1, yoyo: true, repeatDelay: 0.14, paused: true })
  const walkFrames = (on) => { t1.paused(!on); t2.paused(!on); if (!on) { gsap.set(f1, { opacity: 1 }); gsap.set(f2, { opacity: 0 }) } }
  const legsAnim = [c.qa('.p-leg'), c.qa('.p-arm')] // the invader has none: its sprite frames do the walking
  void legsAnim
  const stride = async (dx, speed) => { walkFrames(true); await c.move(c.x() + dx, { speed }); walkFrames(false) }
  let last
  while (c.alive()) {
    if (c.track === 'icon') await c.hop(clamp(c.x() + rand(-30, 30), 6, 4000), c.g().floorY, { h: 8 })
    const g = c.g()
    const a = c.still ? 'idle' : c.pick([['walk', 4], ['dockwalk', 2], ['climb', 3], ['hang', 3], ['jump', 2]], last); last = a
    if (a === 'idle') await c.wait(rand(2, 4))
    else if (a === 'walk') { await c.goTrack('roof'); c.land('roof'); await stride(side(g, c.x()) * rand(100, 320), 70) }
    else if (a === 'jump') { await c.goTrack('roof'); c.land('roof'); await c.to(c.el, { y: g.roofY - 22, duration: 0.25, ease: 'power2.out' }); await c.to(c.el, { y: g.roofY, duration: 0.3, ease: 'bounce.out' }) }
    else if (a === 'dockwalk') {
      if (!g.dock) continue
      await c.goTrack('dock', clamp(c.x(), g.dock.left + 4, g.dock.right - c.w - 4)); c.land('dock')
      const lo = g.dock.left + 4, hi = g.dock.right - c.w - 4
      await stride(clamp(c.x() + side({ minX: lo, maxX: hi }, c.x()) * rand(80, 220), lo, hi) - c.x(), 60)
    } else if (a === 'climb') {
      const s = await climbIcon(c)
      if (s) { await c.to(c.el, { y: c.y() - 10, duration: 0.2, ease: 'power2.out', yoyo: true, repeat: 1 }); await c.wait(rand(0.8, 1.6)) }
    } else if (a === 'hang') {
      // spider-style: jumps up, flips upside down and walks along the dock's top edge
      if (!g.dock) continue
      const lo = g.dock.left + 4, hi = g.dock.right - c.w - 4
      c.track = 'ceil'
      await Promise.all([c.hop(clamp(c.x(), lo, hi), g.ceilY, { h: 16, dur: 0.6 }), c.to(c.tilt, { rotation: 180, transformOrigin: '50% 50%', duration: 0.6, ease: 'power2.inOut' })])
      const dir = side({ minX: lo, maxX: hi }, c.x())
      await stride(clamp(c.x() + dir * rand(70, 200), lo, hi) - c.x(), 45)
      await c.wait(rand(0.4, 1.2))
      c.track = 'dock'
      await Promise.all([c.to(c.el, { y: g.floorY, duration: 0.4, ease: 'power2.in' }), c.to(c.tilt, { rotation: 0, duration: 0.4, ease: 'power2.in' })])
      await c.to(c.q('.p-bob'), { scaleY: 0.85, duration: 0.1, yoyo: true, repeat: 1, transformOrigin: '50% 100%' })
    }
  }
}

// ---------- Snowman: cold air, snowflakes and a trail that melts away behind him ----------
export const TRAIL_STEP = 10 // px between marks
export const TRAIL_KEEP = 50 // marks this close to the snowman stay fully white
export const TRAIL_GONE = 140 // ...and are gone beyond this
export const trailOpacity = (dist) => (dist <= TRAIL_KEEP ? 1 : dist >= TRAIL_GONE ? 0 : 1 - (dist - TRAIL_KEEP) / (TRAIL_GONE - TRAIL_KEEP))

export async function snowman(c) {
  breathe(c, 0.8, 1.6)
  c.loop(c.q('.p-mist'), { scale: 1.12, opacity: 0.65, transformOrigin: '50% 50%', duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  const walkSway = sway(c, 4, 0.34); walkSway.pause()
  const mk = (cls, css) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, css); return d }
  // snowflakes drifting off him
  ;(async () => {
    while (c.alive()) {
      if (!c.still || Math.random() < 0.5) {
        const f = mk('pet-flake', { left: rand(-8, c.w + 4) + 'px', top: rand(-4, c.h * 0.5) + 'px', width: rand(2, 3.6) + 'px', height: rand(2, 3.6) + 'px' })
        c.el.appendChild(f)
        c.to(f, { y: rand(26, 46), x: rand(-10, 10), opacity: 0, duration: rand(1.2, 2.1), ease: 'none' }).then(() => f.remove())
      }
      await c.wait(rand(0.22, 0.5))
    }
  })()
  // the trail: a mark every few pixels, fading by distance from him
  const marks = []
  const tick = () => {
    const mid = c.x() + c.w / 2
    for (let i = marks.length - 1; i >= 0; i--) {
      const d = Math.abs(marks[i].x - mid), o = trailOpacity(d)
      if (o <= 0) { marks[i].el.remove(); marks.splice(i, 1) } else marks[i].el.style.opacity = String(o)
    }
  }
  gsap.ticker.add(tick)
  c.onStop(() => { gsap.ticker.remove(tick); marks.forEach((m) => m.el.remove()) })
  let walked = 0
  const leave = () => {
    const g = c.g()
    walked += 1
    const el = mk('pet-trail', { left: c.x() + c.w / 2 - 5 + (walked % 2 ? -3 : 3) + 'px', top: g.floorY + c.h - 4 + 'px' })
    c.layer.appendChild(el); marks.push({ el, x: c.x() + c.w / 2 })
  }
  let lastMark = c.x()
  const onUpdate = () => { if (Math.abs(c.x() - lastMark) >= TRAIL_STEP) { lastMark = c.x(); leave() } }
  let last
  while (c.alive()) {
    const g = c.g(); c.land('dock')
    const a = c.still ? 'rest' : c.pick([['rest', 2], ['walk', 6]], last); last = a
    if (a === 'rest') { await c.wait(rand(1.2, 3)); continue }
    walkSway.play()
    await c.move(c.x() + side(g, c.x()) * rand(60, 260), { speed: rand(22, 34), onUpdate })
    walkSway.pause(); gsap.to(c.q('.p-body'), { rotation: 0, duration: 0.2 })
  }
}

// ---------- Neon robot: patrols with a glowing visor ----------
export async function robot(c) {
  breathe(c, 1, 1.1); blink(c)
  c.loop(c.q('.p-antenna'), { opacity: 0.35, duration: 0.8, yoyo: true, repeat: -1, ease: 'sine.inOut' })
  const waddle = sway(c, 3, 0.3); waddle.pause()
  let last
  while (c.alive()) {
    const g = c.g(); c.land('dock')
    const a = c.still ? 'rest' : c.pick([['rest', 2], ['patrol', 5], ['scan', 3]], last); last = a
    if (a === 'rest') await c.wait(rand(1.5, 3.5))
    else if (a === 'patrol') {
      waddle.play()
      await c.move(c.x() + side(g, c.x()) * rand(100, 300), { speed: 60 })
      waddle.pause(); gsap.to(c.q('.p-body'), { rotation: 0, duration: 0.2 })
    } else {
      const v = c.q('.p-visor')
      for (const dx of [-5, 5, -5, 0]) await c.to(v, { x: dx, duration: 0.3, ease: 'sine.inOut' })
      await c.wait(0.4)
    }
  }
}

// ---------- Poro: a bouncy snow-furball ----------
export async function poro(c) {
  const body = c.q('.p-body'), ears = c.qa('.p-ear'), tongue = c.q('.p-tongue'), bob = c.q('.p-bob')
  breathe(c, 1.1, 0.9); blink(c)
  gsap.set(ears, { transformOrigin: '50% 100%' })
  c.loop(ears, { rotation: 6, startAt: { rotation: -6 }, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  let last
  while (c.alive()) {
    c.land('dock')
    const a = c.still ? 'rest' : c.pick([['rest', 2], ['bounce', 5], ['wiggle', 3], ['snack', 2], ['curious', 2]], last); last = a
    const g = c.g()
    if (a === 'rest') await c.wait(rand(1.5, 3.5))
    else if (a === 'bounce') {
      const dir = side(g, c.x()), n = Math.round(rand(2, 5))
      for (let i = 0; i < n && c.alive(); i++) {
        const nx = clamp(c.x() + dir * rand(26, 42), g.minX, g.maxX)
        await c.to(bob, { scaleY: 0.82, scaleX: 1.12, duration: 0.1, transformOrigin: '50% 100%' }) // crouch
        c.to(bob, { scaleY: 1.08, scaleX: 0.95, duration: 0.14, transformOrigin: '50% 100%' })
        await c.hop(nx, g.floorY, { h: 6, dur: 0.4 })
        await c.to(bob, { scaleY: 0.88, scaleX: 1.08, duration: 0.08, transformOrigin: '50% 100%' }) // land
        await c.to(bob, { scaleY: 1, scaleX: 1, duration: 0.18, ease: 'back.out(3)', transformOrigin: '50% 100%' })
      }
    } else if (a === 'wiggle') {
      gsap.set(body, { transformOrigin: '50% 100%' })
      for (let i = 0; i < 8 && c.alive(); i++) await c.to(body, { rotation: i % 2 ? 9 : -9, duration: 0.07, ease: 'sine.inOut' })
      await c.to(body, { rotation: 0, duration: 0.18, ease: 'back.out(3)' })
      await c.to(bob, { y: -4, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' })
    } else if (a === 'snack') {
      c.to(tongue, { opacity: 1, duration: 0.12 })
      for (let i = 0; i < 6 && c.alive(); i++) await c.to(bob, { scaleY: i % 2 ? 1 : 0.9, scaleX: i % 2 ? 1 : 1.06, duration: 0.16, transformOrigin: '50% 100%' })
      await c.to(tongue, { opacity: 0, duration: 0.2 })
      await c.to(bob, { scaleY: 1, scaleX: 1, duration: 0.15 })
    } else if (a === 'curious') {
      gsap.set(body, { transformOrigin: '50% 100%' })
      await c.to(body, { rotation: -12, duration: 0.3, ease: 'power2.out' }); await c.wait(rand(0.5, 1))
      await c.to(body, { rotation: 12, duration: 0.4, ease: 'power2.inOut' }); await c.wait(rand(0.5, 1))
      await c.to(body, { rotation: 0, duration: 0.3, ease: 'back.out(2)' })
    }
  }
}

export const BRAINS = { poro, prism, bully, 'ghost-white': ghost, 'ghost-black': ghost, camo, pixel, snowman, robot }
