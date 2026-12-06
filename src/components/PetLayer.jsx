import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ART } from '../pets/art.jsx'
import { findPet } from '../pets/data.js'
import { startRig } from '../pets/engine.js'
import { BRAINS } from '../pets/brains.js'

// The pet that lives in the bar. It is only decoration: it moves over the bar's own icons, never changes them, never takes
// a click (the mouse goes straight through it), and runs only while shown.
export default function PetLayer({ petId, name, still = false, opening = null, paused = false }) {
  const rigRef = useRef(null)
  const layer = useRef(null), el = useRef(null)
  const spec = findPet(petId)
  useEffect(() => {
    if (!spec || !el.current) return undefined
    const rig = startRig(el.current, spec, { layer: layer.current, still, opening })
    rigRef.current = rig
    rig.start(BRAINS[spec.id])
    return () => { rig.stop(); rigRef.current = null; gsap.killTweensOf(el.current) }
  }, [petId, still]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rigRef.current) rigRef.current.setPaused(paused) }, [paused, petId])
  if (!spec) return null
  const Art = ART[spec.id]
  return (
    <div ref={layer} className="pet-layer">
      <div ref={el} className={'pet pet-' + spec.id} aria-hidden="true" data-name={name} style={{ width: spec.w, height: spec.h }}>
        {name && <span className="pet-name">{name}</span>}
        <div className="pet-tilt"><div className="pet-flip"><Art w={spec.w} h={spec.h} /></div></div>
      </div>
    </div>
  )
}
