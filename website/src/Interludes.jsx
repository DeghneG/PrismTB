import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const RAYS = [
  { c: '#FF6B6B', y: 250 },
  { c: '#FFB547', y: 340 },
  { c: '#4ADE9A', y: 430 },
  { c: '#8FB4FF', y: 520 },
  { c: '#A78BFA', y: 610 },
]
const motionOK = '(prefers-reduced-motion: no-preference)'

// The logo's idea as a scroll scene: a white beam enters a prism and leaves as the five colours of the mark.
// The section is a tall block with a pinned (sticky) screen; scrolling plays the drawing forwards and back.
export function PrismInterlude() {
  const root = useRef(null)
  const host = useRef(null)
  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add(motionOK, () => {
      const q = gsap.utils.selector(root)
      const dash = (el) => { const len = el.getTotalLength(); gsap.set(el, { strokeDasharray: len, strokeDashoffset: len }); return len }
      const beam = q('.pr-in')[0], inner = q('.pr-inner')[0], rays = q('.pr-ray'), tri = q('.pr-tri')[0], text = q('.s-prism-text')[0]
      dash(beam); dash(inner); rays.forEach(dash)
      gsap.set(tri, { opacity: 0.25 }); gsap.set(text, { opacity: 0, y: 24 })
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
      })
      tl.to(beam, { strokeDashoffset: 0, duration: 3 })
        .to(tri, { opacity: 1, duration: 0.8 }, 2.5)
        .to(inner, { strokeDashoffset: 0, duration: 0.8 }, 3)
        .to(rays, { strokeDashoffset: 0, duration: 2.4, stagger: 0.25 }, 3.7)
        .to(text, { opacity: 1, y: 0, duration: 1.4, ease: 'power2.out' }, 6.6)
        .to({}, { duration: 1.2 }) // a moment to rest on the finished picture
      return () => { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill() }
    })
    // the same scroll drives the 3D prism when this browser can draw it (the flat drawing underneath is the fallback)
    mm.add(motionOK, () => {
      let dead = false, api = null, trigger = null
      const canvas = document.createElement('canvas')
      let gl = null; try { gl = canvas.getContext('webgl2') } catch { gl = null }
      if (!gl) return
      import('./prism3d.js').then(({ createPrismScene }) => {
        if (dead) return
        try {
          api = createPrismScene(host.current)
          root.current.classList.add('has-3d')
          const proxy = { p: 0 }
          const tw = gsap.to(proxy, { p: 1, ease: 'none', onUpdate: () => api.setProgress(proxy.p), scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
          trigger = tw
        } catch { api = null }
      }).catch(() => {})
      return () => { dead = true; if (trigger) { trigger.scrollTrigger && trigger.scrollTrigger.kill(); trigger.kill() } if (api) api.dispose(); root.current && root.current.classList.remove('has-3d') }
    })
    return () => mm.revert()
  }, [])

  return (
    <section id="light" className="s-prism" ref={root} aria-label="One white beam enters a prism and leaves as five colours">
      <div className="s-prism-pin">
        <div className="s-prism-3d" ref={host} />
        <svg className="s-prism-svg" viewBox="0 0 1600 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path className="pr-in" d="M0 430 H710" />
          <path className="pr-tri" d="M800 270 L930 500 L670 500 Z" />
          <path className="pr-inner" d="M710 430 L879 410" />
          {RAYS.map((r) => <path key={r.c} className="pr-ray" d={`M879 410 L1600 ${r.y}`} style={{ color: r.c }} />)}
        </svg>
        <div className="s-prism-text">
          <h2 data-no-reveal>Light in. Colour out.</h2>
          <p>The same idea as the logo. Pick any accent and the whole bar follows.</p>
        </div>
      </div>
    </section>
  )
}
