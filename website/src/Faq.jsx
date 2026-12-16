import { useEffect, useId, useRef, useState } from 'react'
import { SITE } from './site.config.js'
import './faq.css'

// Every answer repeats a fact already stated elsewhere on the page or true in the app; nothing here is new.
// Order is the order of importance: what a cautious visitor asks first.
const QA = [
  { q: 'Is it free?', a: 'Yes. It is free, and the source is on GitHub.' },
  { q: 'What if it crashes? Will I lose my taskbar?', a: 'No. It writes down every change, and the next launch undoes any leftover one. Quitting brings the stock taskbar straight back.' },
  { q: 'Does it send my data anywhere?', a: 'Only the weather asks Open-Meteo, using the city text you type. No accounts, no analytics.' },
  { q: 'Does it work on Windows 11?', a: 'It is tested on Windows 10 only. On Windows 11, hiding the stock taskbar and the ^ button are the parts most likely to differ.' },
  { q: 'How do I uninstall it?', a: 'Installer: Windows Settings, Apps, PrismTB, Uninstall. Portable: quit PrismTB and delete the file. Settings stay in a folder called prismtb inside %APPDATA% until you delete it.' },
  { q: 'Will Windows warn me when I install it?', a: 'Yes. The installer is unsigned, so SmartScreen warns about an unknown publisher. Choose More info, then Run anyway.' },
  { q: 'Does it update itself?', a: 'The installed version checks GitHub on start and every 6 hours, and installs a new release when you quit. The portable file does not update itself.' },
  { q: 'Does it use much CPU or memory?', a: 'CPU sits near zero when idle. Memory is roughly 110 MB with one bar and 140 MB with two, because it is built with Electron.' },
  { q: 'Do I get a bar on every monitor?', a: 'By default, yes, at roughly 25 MB per extra bar. Set Show bar on to Main only to keep the normal taskbar on your other monitors.' },
  { q: 'Can I choose which apps are on the dock?', a: 'Yes. Right-click a tile to pin, unpin or move it, or use the dock editor in Settings.' },
  { q: 'Where do I report a bug?', a: 'On GitHub, under Issues. Say which Windows version you use and how many monitors.' },
]

// Wide screens pick a question and read one answer; narrow ones get a plain accordion.
const useNarrow = () => {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(max-width: 960px)')
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}

export default function Faq() {
  const base = useId()
  const narrow = useNarrow()
  const [sel, setSel] = useState(0)
  const [open, setOpen] = useState(-1)
  const tabs = useRef([])

  const onKey = (e) => {
    const k = e.key
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(k)) return
    e.preventDefault()
    const n = k === 'Home' ? 0 : k === 'End' ? QA.length - 1 : (sel + (k === 'ArrowDown' ? 1 : -1) + QA.length) % QA.length
    setSel(n)
    tabs.current[n]?.focus()
  }

  return (
    <section id="faq" className="s-section">
      <div className="faq">
        <h2>Questions, answered.</h2>

        {narrow ? (
          <ul className="faq-list">
            {QA.map((item, i) => (
              <li key={item.q}>
                <button type="button" className="faq-tab" aria-expanded={open === i} aria-controls={base + i} onClick={() => setOpen(open === i ? -1 : i)}>
                  <span>{item.q}</span>
                </button>
                {open === i && <p className="faq-inline" id={base + i}>{item.a}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="faq-body">
            <div className="faq-list" role="tablist" aria-orientation="vertical" aria-label="Questions" onKeyDown={onKey}>
              {QA.map((item, i) => (
                <button
                  key={item.q} type="button" role="tab" id={base + 't' + i} ref={(el) => (tabs.current[i] = el)}
                  aria-selected={sel === i} aria-controls={base + 'p'} tabIndex={sel === i ? 0 : -1}
                  className="faq-tab" onClick={() => setSel(i)}
                >
                  <span>{item.q}</span>
                </button>
              ))}
            </div>
            <div className="faq-panel" role="tabpanel" id={base + 'p'} aria-labelledby={base + 't' + sel}>
              <p className="faq-answer" key={sel}>{QA[sel].a}</p>
              <p className="faq-more">Still stuck? <a href={`${SITE.repo}/issues`}>Ask on GitHub</a></p>
            </div>
          </div>
        )}

        {narrow && <p className="faq-more">Still stuck? <a href={`${SITE.repo}/issues`}>Ask on GitHub</a></p>}
      </div>
    </section>
  )
}
