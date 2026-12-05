import { useLayoutEffect, useRef, useState } from 'react'
import App from '@app/App.jsx'
import { Desk } from './Faux.jsx'

const DESIGN_W = 1280
const DESIGN_H = 680

// A framed sample desktop with a real, working copy of the PrismTB bar at its foot. The desktop is drawn at a fixed
// 1280 x 680 and scaled to fit, so the bar is always seen in the same proportions as on a real screen.
//   look / onLook: the bar's look (settings) and how it changes.  panel / hover / menu: hold a Start menu, a hover
//   preview or a right-click menu open.  reserve: draw the dashed line where maximized windows stop.
// The app that matches each sample desktop's front window, so the bar lights the right tile (ids from the demo windows in hooks.js).
const FRONT_APP = { a: 3, b: 2, c: 3 } // a: Code editor, b: browser, c: Code editor
export default function Stage({ appKey, look, onLook = () => {}, demo, panel, hover, menu, query, showcase, desk = 'a', wall = 'a', reserve = false, label, className = '' }) {
  const box = useRef(null)
  const [w, setW] = useState(0)
  // Measure before the first paint so the stage never flashes at a wrong size and shifts the page.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    setW(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const narrow = w > 0 && w < 600
  const dw = narrow ? 760 : DESIGN_W
  const dh = narrow ? 560 : DESIGN_H
  const scale = w ? w / dw : 0.5

  return (
    <figure className={`s-stage ${narrow ? 's-stage-narrow' : ''} ${className}`} aria-label={label || 'A sample desktop with the PrismTB bar'}>
      <div className="s-stage-box" ref={box} style={{ height: dh * scale }}>
        <div className={`s-stage-inner s-wall-${wall}`} style={{ width: dw, height: dh, transform: `scale(${scale})` }}>
          {!narrow && <Desk variant={desk} />}
          {narrow && <Desk variant="c" />}
          {reserve && <span className="s-reserve-line" style={{ bottom: 52 }} />}
          <App key={appKey} embedded scoped intro={false} settings={look} onSettings={onLook} demo={{ ...demo, activeId: FRONT_APP[narrow ? 'c' : desk] }} forcePanel={panel} forceHover={hover} forceMenu={menu} forceQuery={query} showcase={showcase} />
        </div>
      </div>
    </figure>
  )
}
