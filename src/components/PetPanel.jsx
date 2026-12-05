import { useEffect, useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { PETS, NAME_MAX, cleanName, petNameOf } from '../pets/data.js'
import { ART } from '../pets/art.jsx'

// Pick the pet on your bar (or none) and give it a name.
export default function PetPanel({ pet, names, onPick, onName }) {
  const root = useRef(null)
  usePanelIn(root)
  const [text, setText] = useState(petNameOf(names, pet))
  const timer = useRef(null)
  useEffect(() => { setText(petNameOf(names, pet)) }, [pet]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(timer.current), [])
  const edit = (v) => {
    setText(v)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onName(pet, cleanName(v)), 400) // saved a moment after you stop typing
  }
  return (
    <div ref={root} className="panel pets" role="dialog" aria-label="Pets">
      <div className="sec">Your pet</div>
      <div className="pet-grid" role="radiogroup" aria-label="Choose a pet">
        {PETS.map((p) => {
          const Art = ART[p.id]
          return (
            <button key={p.id} type="button" role="radio" aria-checked={pet === p.id} aria-label={p.label} className={'pet-opt' + (pet === p.id ? ' on' : '')} onClick={() => onPick(p.id)} title={p.blurb}>
              <span className="pet-prev"><Art w={Math.round(p.w * 1.3)} h={Math.round(p.h * 1.3)} /></span>
              <small>{petNameOf(names, p.id)}</small>
            </button>
          )
        })}
        <button type="button" role="radio" aria-checked={!pet || pet === 'off'} aria-label="No pet" className={'pet-opt off' + (!pet || pet === 'off' ? ' on' : '')} onClick={() => onPick('off')}>
          <span className="pet-prev">×</span><small>No pet</small>
        </button>
      </div>
      {pet && pet !== 'off' && (
        <>
          <label className="pet-namebox"><span>Name</span><input type="text" value={text} maxLength={NAME_MAX} spellCheck={false} aria-label="Pet name" placeholder={PETS.find((p) => p.id === pet)?.name} onChange={(e) => edit(e.target.value)} /></label>
          <small className="hint-line">{PETS.find((p) => p.id === pet)?.blurb}. It lives inside the bar and clicks pass straight through it. Each monitor's bar has its own.</small>
        </>
      )}
    </div>
  )
}
