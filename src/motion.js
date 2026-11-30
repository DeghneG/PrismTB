import { useEffect, useLayoutEffect } from 'react'
import gsap from 'gsap'

// Reduced motion if the user switched it on in PrismTB's settings, or Windows animations are off (the OS preference).
// The setting is read from the saved copy too, because the intro runs before settings finish loading.
const reduced = () => {
  if (document.documentElement.dataset.reduceMotion === 'true') return true
  try { if (JSON.parse(localStorage.getItem('prism-settings') || '{}').reduceMotion === true) return true } catch {}
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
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

// Panels fade and lift in from just above their resting place.
export function usePanelIn(ref) {
  useLayoutEffect(() => {
    if (!ref.current || reduced()) return
    const tween = gsap.from(ref.current, { y: 14, scale: 0.97, autoAlpha: 0, duration: 0.3, ease: 'expo.out', clearProps: 'transform,opacity,visibility' })
    return () => tween.kill()
  }, [ref])
}

export function useEscape(onClose) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
}
