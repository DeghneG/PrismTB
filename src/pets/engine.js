// The small animation engine behind the pets. Everything moves with GSAP transforms, and everything GSAP starts here is
// remembered, so stopping a pet (another pet picked, pets turned off) stops all of it at once.
import gsap from 'gsap'

export const rand = (a, b) => a + Math.random() * (b - a)
export const pick = (a) => a[Math.floor(Math.random() * a.length)]
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// Pick what to do next by weight, never the same thing twice in a row. table: [[name, weight], ...]
export function choose(table, last, rnd = Math.random) {
  const forced = typeof globalThis.__petPick === 'function' ? globalThis.__petPick(table.map(([n]) => n)) : null // test seam: lets QA ask for one behaviour
  if (forced) return forced
  const ok = table.filter(([n]) => n !== last)
  const list = ok.length ? ok : table
  let r = rnd() * list.reduce((s, [, w]) => s + w, 0)
  for (const [n, w] of list) if ((r -= w) <= 0) return n
  return list[list.length - 1][0]
}

// Where the bar is right now, read from the page: the roof (top edge of the islands), the dock's floor and ceiling
// inside it, and every icon. Read fresh before each move, so a bar that grew or moved is never walked off.
export function readGeometry(w, h, free = false, root = null) {
  // Everything is measured relative to the pet layer (root) and divided by how much the page scales it on screen, so the
  // same numbers work on the real bar (full screen, 100%) and in a scaled, camera-moved copy on the website.
  const L = root ? root.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }
  const W = root ? root.offsetWidth || L.width : innerWidth, H = root ? root.offsetHeight || L.height : innerHeight
  const k = root && root.offsetWidth ? L.width / root.offsetWidth || 1 : 1
  const scope = root ? root.parentElement : document
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: (r.left - L.left) / k, top: (r.top - L.top) / k, right: (r.right - L.left) / k, bottom: (r.bottom - L.top) / k, width: r.width / k, height: r.height / k } }
  const islands = [...scope.querySelectorAll('.island')].map(box).filter((r) => r.width > 0 && r.height > 0)
  const strip = scope.querySelector('.strip')
  const sr = strip && getComputedStyle(strip).display !== 'none' ? box(strip) : null
  const top = Math.min(...islands.map((r) => r.top), sr ? sr.top : Infinity)
  const roof = Number.isFinite(top) ? top : H - 56
  const dockEl = scope.querySelector('.dock')
  const dock = dockEl ? box(dockEl) : null
  const slots = dockEl ? [...dockEl.querySelectorAll('.slot')].map(box).filter((r) => r.width > 0) : []
  // The lane pets live in: the whole translucent strip in the Bar and Clear styles, otherwise the dock island.
  const lane = sr || dock
  const lo = free || !lane ? 6 : lane.left + 4, hi = free || !lane ? W - w - 6 : lane.right - w - 4
  return {
    W, H, roof, dock, slots, lane,
    minX: lo, maxX: Math.max(lo, hi),
    roofY: roof - h + 1, // feet on the top edge of the bar
    floorY: lane ? lane.bottom - h - 2 : roof - h + 1, // feet on the floor inside the bar
    ceilY: dock ? dock.top + 3 : roof - h + 1, // hanging from the dock's top edge (upside down)
  }
}

// el: the .pet element (positioned at 0,0, moved by GSAP x / y). spec: { w, h }. opts: { layer, still }
export function startRig(el, spec, opts = {}) {
  const live = new Set(), stops = []
  let dead = false, opening = opts.opening || null, paused = false
  const flip = el.querySelector('.pet-flip'), tilt = el.querySelector('.pet-tilt')
  const keep = (t) => { live.add(t); return t }
  const c = {
    el, flip, tilt, layer: opts.layer || el.parentElement, w: spec.w, h: spec.h, still: !!opts.still, track: spec.free ? 'roof' : 'dock',
    q: (s) => el.querySelector(s),
    qa: (s) => [...el.querySelectorAll(s)],
    alive: () => !dead,
    g: () => readGeometry(spec.w, spec.h, !!spec.free, opts.layer),
    x: () => gsap.getProperty(el, 'x'),
    y: () => gsap.getProperty(el, 'y'),
    onStop: (fn) => stops.push(fn),
    // What to do next: the first time, the opening action if the pet has one (the website film uses this), else by weight.
    pick(table, last) { if (opening && table.some(([n]) => n === opening)) { const o = opening; opening = null; return o } return choose(table, last) },
    // An animation that repeats for as long as the pet lives.
    loop: (target, vars) => keep(gsap.to(target, vars)),
    // An animation to wait for. Stopping the pet ends the wait.
    to: (target, vars) => new Promise((res) => {
      if (dead) return res()
      const t = keep(gsap.to(target, { ...vars, onComplete: () => { live.delete(t); res() }, onInterrupt: res }))
    }),
    wait: (s) => new Promise((res) => {
      if (dead) return res()
      const t = keep(gsap.delayedCall(s, () => { live.delete(t); res() }))
    }),
    face: (dir) => gsap.set(flip, { scaleX: dir < 0 ? -1 : 1, transformOrigin: '50% 50%' }),
    // Walk or glide to x at a speed (pixels per second), turning to face the way it goes.
    move(x, { speed = 50, ease = 'none', y, onUpdate } = {}) {
      const g = readGeometry(spec.w, spec.h, !!spec.free, opts.layer)
      const tx = clamp(x, g.minX, g.maxX)
      const dx = tx - c.x()
      if (Math.abs(dx) < 1) return Promise.resolve()
      c.face(dx)
      const vars = { x: tx, duration: Math.abs(dx) / speed, ease, onUpdate }
      if (y != null) vars.y = y
      return c.to(el, vars)
    },
    // A jump in an arc to (x, y).
    async hop(x, y, { h = 14, dur = 0.55 } = {}) {
      const y0 = c.y(), g = readGeometry(spec.w, spec.h, !!spec.free, opts.layer), tx = clamp(x, g.minX, g.maxX)
      if (tx !== c.x()) c.face(tx - c.x())
      await Promise.all([
        c.to(el, { x: tx, duration: dur, ease: 'none' }),
        (async () => { await c.to(el, { y: Math.min(y0, y) - h, duration: dur * 0.45, ease: 'power2.out' }); await c.to(el, { y, duration: dur * 0.55, ease: 'power2.in' }) })(),
      ])
    },
    // Hop between the roof and the dock when a move needs the other one.
    async goTrack(track, x) {
      if (c.track === track) return
      const g = readGeometry(spec.w, spec.h, !!spec.free, opts.layer)
      const y = track === 'roof' ? g.roofY : track === 'ceil' ? g.ceilY : g.floorY
      const tx = x ?? c.x()
      c.track = track
      await c.hop(tx, y, { h: track === 'roof' ? 18 : 12 })
    },
    // The pet stands where its track says (the bar may have moved since the last look).
    land(track = c.track) {
      const g = readGeometry(spec.w, spec.h, !!spec.free, opts.layer)
      c.track = track
      gsap.set(el, { y: track === 'roof' ? g.roofY : track === 'ceil' ? g.ceilY : g.floorY })
    },
  }
  const g0 = readGeometry(spec.w, spec.h, !!spec.free, opts.layer)
  gsap.set(el, { x: rand(g0.minX, Math.max(g0.minX + 1, g0.maxX)), y: spec.free ? g0.roofY : g0.floorY, opacity: 1 })
  return {
    c,
    start(brain) { Promise.resolve().then(() => brain(c)).catch(() => {}) },
    setPaused(p) { paused = !!p; live.forEach((t) => t.paused(paused)) },
    stop() {
      dead = true
      live.forEach((t) => t.kill())
      live.clear()
      stops.forEach((f) => { try { f() } catch { /* already gone */ } })
    },
  }
}

// Swing a set of legs back and forth. Each leg says where it hangs from (data-ox / data-oy) and its phase (data-ph: 1 or -1).
export function swingLegs(c, legs, amp, dur) {
  const ts = legs.map((l) => {
    const ph = Number(l.dataset.ph) || 1
    gsap.set(l, { svgOrigin: (l.dataset.ox || 0) + ' ' + (l.dataset.oy || 0) })
    return c.loop(l, { rotation: amp * ph, startAt: { rotation: -amp * ph }, duration: dur, ease: 'sine.inOut', yoyo: true, repeat: -1 })
  })
  return () => { ts.forEach((t) => t.kill()); gsap.to(legs, { rotation: 0, duration: 0.15 }) }
}
