import { useEffect, useLayoutEffect } from 'react'
import gsap from 'gsap'

// Reduced motion if the user switched it on in PrismTB's settings, or Windows animations are off (the OS preference).
// The setting is read from the saved copy too, because the intro runs before settings finish loading.
const reduced = () => {
  if (document.documentElement.dataset.reduceMotion === 'true') return true
  try { if (JSON.parse(localStorage.getItem('prism-settings') || '{}').reduceMotion === true) return true } catch {}
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// The bar's idle motion (a pet breathing, blinking, walking) runs at 30 frames a second, which halves what it costs and
// looks the same on something that small. Anything bigger (a panel opening, a button press) runs at the full 60 for a
// moment, then it drops back. While a full-screen game is in front, all of it stops.
const CALM_FPS = 30
let calmTimer = 0, calmOn = false // only the real bar runs calm; the website's sample bar and film stay at full speed
export function calm() { if (calmOn) gsap.ticker.fps(CALM_FPS) }
export function burst(ms = 900) {
  if (!calmOn) return
  gsap.ticker.fps(60)
  clearTimeout(calmTimer)
  calmTimer = setTimeout(calm, ms)
}
export function useQuiet(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    calmOn = true; calm()
    const off = window.prism?.onQuiet?.((on) => {
      document.documentElement.dataset.quiet = on ? 'true' : 'false'
      if (on) gsap.ticker.sleep(); else gsap.ticker.wake()
    })
    return () => { if (off) off(); calmOn = false; gsap.ticker.fps(60) }
  }, [enabled])
}

// One authored moment: islands rise in, then the dock slots settle in a quick wave.
export function useIntro(enabled = true) {
  useLayoutEffect(() => {
    if (!enabled || reduced()) return
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .from('.island', { y: 36, autoAlpha: 0, duration: 0.8, stagger: 0.09 })
        .from('.dock .slot', { y: 14, autoAlpha: 0, duration: 0.5, stagger: 0.035 }, 0.2)
    })
    return () => ctx.revert()
  }, [])
}

// Panels spring open from the corner they hang from, their rows rise in one after another, and on close they shrink
// back toward it. (Panels are removed by React the moment they close, so the closing animation plays on a copy.)
const CORNER_PANELS = '.quick, .calendar, .scenes, .work-pick, .work, .games-panel, .pets'
export function usePanelIn(ref) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reduced()) return
    const origin = el.matches(CORNER_PANELS) ? '100% 100%' : '50% 100%'
    const kids = [...el.children]
    const rows = kids.length > 2 ? kids : [...el.querySelectorAll('.pet-opt, .mx-row, .qtile, .qrow, .seg-btn')]
    const rise = rows.slice(0, 14)
    burst()
    const tl = gsap.timeline()
    tl.from(el, { y: 20, scale: 0.9, autoAlpha: 0, transformOrigin: origin, duration: 0.5, ease: 'back.out(1.5)', clearProps: 'transform,opacity,visibility,transformOrigin' }, 0)
    if (rise.length) tl.from(rise, { y: 10, autoAlpha: 0, duration: 0.35, ease: 'power3.out', stagger: Math.min(0.03, 0.3 / rise.length), clearProps: 'transform,opacity,visibility' }, 0.1)
    const parent = el.parentNode
    return () => {
      tl.kill()
      if (!parent || reduced()) return
      const ghost = el.cloneNode(true)
      ghost.removeAttribute('role'); ghost.setAttribute('aria-hidden', 'true'); ghost.setAttribute('data-leaving', '')
      ghost.style.pointerEvents = 'none'
      parent.appendChild(ghost)
      gsap.to(ghost, { y: 12, scale: 0.94, autoAlpha: 0, transformOrigin: origin, duration: 0.2, ease: 'power2.in', onComplete: () => ghost.remove() })
    }
  }, [ref])
}

// Every button gives under the finger and springs back, and a chip that switches on pulses once.
export function useButtonFeel() {
  useEffect(() => {
    if (reduced()) return
    const hit = (e) => { const t = e.target.closest && e.target.closest('button, .chip, .seg-btn'); return t && !t.closest('.dock') && !t.classList.contains('static') && !t.disabled ? t : null }
    let held = null
    const down = (e) => { const t = hit(e); if (!t) return; held = t; burst(700); gsap.to(t, { scale: 0.9, duration: 0.09, ease: 'power2.out', overwrite: 'auto' }) }
    const up = () => { if (!held) return; const t = held; held = null; gsap.to(t, { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.4)', overwrite: 'auto', clearProps: 'transform' }) }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointerup', up, true)
    document.addEventListener('pointercancel', up, true)
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        const t = m.target
        if (!(t instanceof Element) || !t.matches('.chip, .seg-btn')) continue
        const was = m.attributeName === 'class' ? (m.oldValue || '').split(' ').includes('on') : m.oldValue === 'true'
        const now = m.attributeName === 'class' ? t.classList.contains('on') : t.getAttribute('aria-pressed') === 'true'
        if (!was && now) gsap.fromTo(t, { scale: 1 }, { scale: 1.2, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out', clearProps: 'transform', overwrite: 'auto' })
      }
    })
    mo.observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'aria-pressed'] })
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true); mo.disconnect() }
  }, [])
}

export function useEscape(onClose) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
}
