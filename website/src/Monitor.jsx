import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// Puts its children on the screen of a 3D monitor (monitor3d.js, loaded only when wanted).
// The children are rendered once into a plain element ("slot"); that element sits in the page as a normal block
// until the 3D scene takes it over, so nothing remounts when the monitor appears. Phones and browsers without
// WebGL keep the flat version.
const webgl = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } }

export default function Monitor({ children, tone, active, still }) {
  const host = useRef(null)
  const slot = useMemo(() => { const d = document.createElement('div'); d.className = 's-mon-slot'; return d }, [])
  const api = useRef(null)
  const live = useRef({ tone, active, still }); live.current = { tone, active, still }
  const [mode, setMode] = useState('flat')

  useLayoutEffect(() => { host.current.appendChild(slot) }, [slot])

  useEffect(() => {
    let dead = false
    const wide = window.matchMedia('(min-width: 760px)')
    const stop = () => { if (api.current) { api.current.dispose(); api.current = null; setMode('flat') } }
    const start = () => {
      if (api.current || !wide.matches || !webgl()) return
      import('./monitor3d.js').then(({ createMonitor }) => {
        if (dead || api.current || !wide.matches) return
        try {
          api.current = createMonitor(host.current, slot, { tone: live.current.tone, still: live.current.still })
          api.current.setActive(live.current.active)
          setMode('3d')
        } catch { api.current = null } // no WebGL after all: the flat film stays
      }).catch(() => {})
    }
    const on = () => (wide.matches ? start() : stop())
    on()
    wide.addEventListener('change', on)
    return () => { dead = true; wide.removeEventListener('change', on); stop() }
  }, [slot])

  useEffect(() => { if (api.current) api.current.setTone(tone) }, [tone])
  useEffect(() => { if (api.current) api.current.setActive(active) }, [active, mode])

  return <div className={'s-mon' + (mode === '3d' ? ' is-3d' : '')} ref={host}>{createPortal(children, slot)}</div>
}
