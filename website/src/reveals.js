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
    // hand the wheel back to the browser only over something that really scrolls on its own (a long Start menu list, the
    // settings panel), never just because the pointer is over a panel: switching between the two is what made scrolling jump
    prevent: (node) => {
      for (let n = node; n && n !== document.body && n.nodeType === 1; n = n.parentElement) {
        if (n.hasAttribute('data-lenis-prevent')) return true
        const oy = getComputedStyle(n).overflowY
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) return true
      }
      return false
    },
  })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (t) => lenis.raf(t * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => { gsap.ticker.remove(tick); lenis.destroy() }
}

// The footer wordmark. As you reach the bottom, the five logo colours sweep across its letters from left to right, like light
// through a prism, and settle into a quiet tint (scrubbed by your scroll, so it runs backwards if you scroll up). Moving the
// mouse over it lifts and lights the letters nearest the pointer. No springs. Both are off for reduced motion.
const SPECTRUM = ['#FF6B6B', '#FFB547', '#4ADE9A', '#8FB4FF', '#A78BFA']
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const spectrumAt = (t) => { // 0..1 across the five colours, as [r, g, b]
  const x = clamp01(t) * (SPECTRUM.length - 1), i = Math.min(SPECTRUM.length - 2, Math.floor(x)), f = x - i
  const a = hexRgb(SPECTRUM[i]), b = hexRgb(SPECTRUM[i + 1])
  return a.map((v, k) => Math.round(v + (b[k] - v) * f))
}
const clamp01 = (v) => Math.min(1, Math.max(0, v))
const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`

export function setupFooterWordmark() {
  const footer = document.querySelector('.s-footer')
  const mark = document.querySelector('.s-footer-mark')
  if (!footer || !mark) return
  const letters = [...mark.querySelectorAll('.fm-l')]
  const cols = letters.map((_, i) => spectrumAt(i / Math.max(1, letters.length - 1)))
  letters.forEach((l, i) => l.style.setProperty('--c', rgba(cols[i], 1)))

  const mm = gsap.matchMedia()
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // 1. the sweep, tied to scroll
    const tl = gsap.timeline({ scrollTrigger: { trigger: footer, start: 'top 80%', end: 'bottom bottom', scrub: 0.6 } })
    letters.forEach((l, i) => {
      tl.to(l, { color: rgba(cols[i], 0.4), duration: 0.35, ease: 'power2.out' }, i * 0.12)
        .to(l, { color: rgba(cols[i], 0.1), duration: 0.6, ease: 'power2.inOut' }, i * 0.12 + 0.35)
    })

    // 2. the letters near the pointer lift and light up
    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      letters.forEach((l) => {
        const r = l.getBoundingClientRect()
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), (e.clientY - (r.top + r.height / 2)) * 0.55)
        const k = Math.max(0, 1 - d / (r.width * 1.7))
        gsap.to(l, { y: -k * 12, scale: 1 + k * 0.03, '--glow': k, duration: 0.5, ease: 'power3.out', overwrite: 'auto' })
      })
    }
    const onLeave = () => gsap.to(letters, { y: 0, scale: 1, '--glow': 0, duration: 0.7, ease: 'power3.out', stagger: 0.015, overwrite: 'auto' })
    mark.addEventListener('pointermove', onMove)
    mark.addEventListener('pointerleave', onLeave)
    return () => {
      mark.removeEventListener('pointermove', onMove); mark.removeEventListener('pointerleave', onLeave)
      tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill()
      gsap.set(letters, { clearProps: 'color,y,scale,--glow' })
    }
  })
  // reduced motion: the letters just rest in their quiet tint
  mm.add('(prefers-reduced-motion: reduce)', () => {
    letters.forEach((l, i) => { l.style.color = rgba(cols[i], 0.1) })
    return () => letters.forEach((l) => { l.style.color = '' })
  })
  return () => mm.revert()
}
