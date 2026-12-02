import { gsap } from 'gsap'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(ScrollTrigger, SplitText)

// Section headlines rise line by line out of a mask as they scroll into view, and the lead paragraph under them follows.
// Nothing runs for visitors who asked for reduced motion; the headlines are then just there.
export function setupHeadlineReveals(root = document) {
  const mm = gsap.matchMedia()
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const heads = root.querySelectorAll('main h2:not([data-no-reveal])')
    heads.forEach((h) => {
      const trigger = { trigger: h, start: 'top 88%', once: true }
      SplitText.create(h, {
        type: 'lines', mask: 'lines', linesClass: 'hl-line', autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, { yPercent: 112, duration: 1, ease: 'expo.out', stagger: 0.09, scrollTrigger: trigger }),
      })
      const lead = h.nextElementSibling && h.nextElementSibling.tagName === 'P' ? h.nextElementSibling : null
      if (lead) gsap.from(lead, { y: 18, opacity: 0, duration: 0.9, ease: 'power3.out', delay: 0.18, scrollTrigger: trigger })
    })
  })
  return () => mm.revert()
}


// A thin line at the very top, split into the five colours of the logo, that fills as you read down the page.
export function setupSpectrumBar() {
  const bar = document.createElement('div')
  bar.className = 's-spectrum'; bar.setAttribute('aria-hidden', 'true')
  bar.innerHTML = '<i></i><i></i><i></i><i></i><i></i>'
  document.body.appendChild(bar)
  const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => { bar.style.clipPath = `inset(0 ${(100 - self.progress * 100).toFixed(2)}% 0 0)`; bar.style.opacity = self.progress > 0.002 ? '1' : '0' } })
  bar.style.clipPath = 'inset(0 100% 0 0)'
  return () => { st.kill(); bar.remove() }
}

// Smooth scrolling (Lenis), wired into GSAP so the pinned scenes and the scroll-driven prism follow the same smoothed scroll.
// Skipped for visitors who asked for reduced motion. Panels with their own scrolling (the settings and Start menus in the
// sample desktops) keep their native wheel behaviour.
export function setupSmoothScroll() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const lenis = new Lenis({
    lerp: 0.09, smoothWheel: true, anchors: true,
    prevent: (node) => !!(node.closest && node.closest('.panel, [data-lenis-prevent]')),
  })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (t) => lenis.raf(t * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => { gsap.ticker.remove(tick); lenis.destroy() }
}
