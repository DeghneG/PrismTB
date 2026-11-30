import { useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { Close } from './Icons.jsx'
import { ACCENTS } from '../data.js'

export default function SettingsPanel({ settings, update, onClose }) {
  const [city, setCity] = useState(settings.city || '')
  const root = useRef(null)
  usePanelIn(root)
  return (
    <div ref={root} className="panel settings" role="dialog" aria-label="PrismTB settings">
      <div className="row head">
        <b>PrismTB settings</b>
        <button className="chip close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>

      <div className="row">
        <span>Theme</span>
        <div className="seg">
          {['dark', 'light', 'retro'].map((t) => (
            <button key={t} className={settings.theme === t ? 'on' : ''} onClick={() => update(t === 'retro' ? { theme: t, accent: '#ffb454' } : { theme: t })}>{t}</button>
          ))}
        </div>
      </div>

      <div className="row">
        <span>Accent</span>
        <div className="swatches">
          {ACCENTS.map((c) => (
            <button
              key={c} aria-label={`Accent ${c}`} className={settings.accent === c ? 'on' : ''}
              style={{ background: c }} onClick={() => update({ accent: c })}
            />
          ))}
        </div>
      </div>

      <div className="row">
        <span>Reserve screen space</span>
        <div className="seg">
          {[[true, 'on'], [false, 'off']].map(([v, l]) => (
            <button key={l} className={!!settings.reserveSpace === v ? 'on' : ''} onClick={() => update({ reserveSpace: v })}>{l}</button>
          ))}
        </div>
      </div>

      <div className="row">
        <span>Hide Windows taskbar</span>
        <div className="seg">
          {[[true, 'on'], [false, 'off']].map(([v, l]) => (
            <button key={l} className={!!settings.hideTaskbar === v ? 'on' : ''} onClick={() => update({ hideTaskbar: v })}>{l}</button>
          ))}
        </div>
      </div>

      <form className="row" onSubmit={(e) => { e.preventDefault(); update({ city: city.trim() }) }}>
        <span>Weather city</span>
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Manila" />
        <button className="seg-btn" type="submit">Set</button>
      </form>

      <div className="row foot">
        <small>Hiding turns on Windows' own taskbar auto-hide and is undone when PrismTB quits.</small>
        <small>Weather looks up only the city you type (Open-Meteo).</small>
        {window.prism && <button className="seg-btn danger" onClick={() => window.prism.quit()}>Quit PrismTB</button>}
      </div>
    </div>
  )
}
