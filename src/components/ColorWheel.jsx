import { useEffect, useRef, useState } from 'react'
import { hexToHsv, hsvToHex } from '../colors.js'

// A colour wheel: angle = hue, distance from the middle = how vivid, the slider = how bright. Hex box for exact colours.
export default function ColorWheel({ value, onChange, label = 'Custom colour' }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value))
  const [text, setText] = useState(value)
  const disc = useRef(null), timer = useRef(null), last = useRef(value)
  useEffect(() => { if (value !== last.current) { last.current = value; setHsv(hexToHsv(value)); setText(value) } }, [value])
  useEffect(() => () => clearTimeout(timer.current), [])

  const commit = (next) => {
    setHsv(next)
    const hex = hsvToHex(next); setText(hex); last.current = hex
    clearTimeout(timer.current); timer.current = setTimeout(() => onChange(hex), 60) // live, without a save on every pixel
  }
  const pick = (e) => {
    const b = disc.current.getBoundingClientRect(), r = b.width / 2
    const dx = e.clientX - (b.left + r), dy = e.clientY - (b.top + r)
    const h = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360 // 0 deg = top, clockwise
    commit({ ...hsv, h, s: Math.min(1, Math.hypot(dx, dy) / r) })
  }
  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e) }
  const move = (e) => { if (e.buttons) pick(e) }
  const key = (e) => {
    const step = e.shiftKey ? 15 : 3
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') commit({ ...hsv, h: (hsv.h + step) % 360 })
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') commit({ ...hsv, h: (hsv.h - step + 360) % 360 })
    else return
    e.preventDefault()
  }
  const rad = (hsv.h - 90) * Math.PI / 180
  const dot = { left: 50 + Math.cos(rad) * hsv.s * 50 + '%', top: 50 + Math.sin(rad) * hsv.s * 50 + '%', background: hsvToHex(hsv) }
  const typed = (v) => {
    setText(v)
    if (/^#[0-9a-f]{6}$/i.test(v)) { const n = hexToHsv(v); setHsv(n); last.current = v.toLowerCase(); clearTimeout(timer.current); timer.current = setTimeout(() => onChange(v.toLowerCase()), 60) }
  }
  return (
    <div className="wheel" role="group" aria-label={label}>
      <div ref={disc} className="wheel-disc" style={{ '--v': hsv.v }} role="slider" tabIndex={0} aria-label="Hue and vividness" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} onPointerDown={down} onPointerMove={move} onKeyDown={key}>
        <i className="wheel-dot" style={dot} />
      </div>
      <input className="wheel-bright" type="range" min={30} max={100} value={Math.max(30, Math.round(hsv.v * 100))} aria-label="Brightness" style={{ '--c': hsvToHex({ ...hsv, v: 1 }) }} onChange={(e) => commit({ ...hsv, v: Number(e.target.value) / 100 })} />
      <label className="wheel-hex"><span>Hex</span><input type="text" value={text} maxLength={7} spellCheck={false} aria-label="Hex colour" onChange={(e) => typed(e.target.value.startsWith('#') ? e.target.value : '#' + e.target.value)} /></label>
    </div>
  )
}
