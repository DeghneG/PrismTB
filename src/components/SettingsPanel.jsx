import { useRef, useState } from 'react'
import { usePanelIn } from '../motion.js'
import { Close } from './Icons.jsx'
import { ACCENTS } from '../data.js'

function Choice({ label, value, options, onChange }) {
  return (
    <div className="row">
      <span>{label}</span>
      <div className="seg">
        {options.map(([v, l]) => (
          <button key={String(v)} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
        ))}
      </div>
    </div>
  )
}

const onOff = [[true, 'On'], [false, 'Off']]

function Slider({ label, value, min, max, unit, onChange }) {
  return (
    <div className="row">
      <span>{label}</span>
      <input
        type="range" min={min} max={max} value={value} aria-label={label}
        style={{ '--pct': ((value - min) / (max - min)) * 100 + '%' }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <small className="qv">{value}{unit}</small>
    </div>
  )
}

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

      <div className="group-title">Appearance</div>
      <Choice
        label="Theme" value={settings.theme}
        options={[['dark', 'Dark'], ['light', 'Light'], ['retro', 'Retro']]}
        onChange={(t) => update(t === 'retro' ? { theme: t, accent: '#ffb454' } : { theme: t })}
      />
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
      <Choice
        label="Style" value={settings.style}
        options={[['islands', 'Islands'], ['bar', 'Bar'], ['clear', 'Clear']]}
        onChange={(v) => update({ style: v })}
      />
      <Slider label="Glass opacity" value={settings.opacity} min={0} max={100} unit="%" onChange={(v) => update({ opacity: v })} />
      <Slider label="Glass blur" value={settings.blur} min={0} max={60} unit="px" onChange={(v) => update({ blur: v })} />
      <Choice
        label="Size" value={settings.uiScale}
        options={[[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large']]}
        onChange={(v) => update({ uiScale: v })}
      />

      <div className="group-title">Left island</div>
      <Choice label="Weather" value={!!settings.showWeather} options={onOff} onChange={(v) => update({ showWeather: v })} />
      <Choice label="CPU / RAM" value={!!settings.showSystem} options={onOff} onChange={(v) => update({ showSystem: v })} />
      <Choice label="Now playing" value={!!settings.showMusic} options={onOff} onChange={(v) => update({ showMusic: v })} />
      <form className="row" onSubmit={(e) => { e.preventDefault(); update({ city: city.trim() }) }}>
        <span>Weather city</span>
        <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Manila" />
        <button className="seg-btn" type="submit">Set</button>
      </form>

      <div className="group-title">System</div>
      <Choice label="Start with Windows" value={!!settings.startAtLogin} options={onOff} onChange={(v) => update({ startAtLogin: v })} />
      <Choice label="Reserve screen space" value={!!settings.reserveSpace} options={onOff} onChange={(v) => update({ reserveSpace: v })} />
      <Choice label="Hide Windows taskbar" value={!!settings.hideTaskbar} options={onOff} onChange={(v) => update({ hideTaskbar: v })} />

      <div className="row foot">
        <small>Hiding turns on Windows' own taskbar auto-hide and is undone when PrismTB quits.</small>
        <small>Weather looks up only the city you type (Open-Meteo).</small>
        {window.prism && <button className="seg-btn danger" onClick={() => window.prism.quit()}>Quit PrismTB</button>}
      </div>
    </div>
  )
}
