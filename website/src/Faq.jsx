import { useId, useMemo, useRef, useState } from 'react'
import { SITE } from './site.config.js'
import './faq.css'

// Every answer repeats a fact already stated elsewhere on the page or true in the app; nothing here is new.
const CATS = ['All', 'Install', 'Safety', 'Using it', 'Monitors']
const QA = [
  { c: 'Install', q: 'How do I uninstall it?', a: 'If you used the installer, open Windows Settings, Apps, find PrismTB and choose Uninstall. If you used the portable file, quit PrismTB and delete the file. Your settings stay in a folder called prismtb inside %APPDATA% until you delete that folder yourself.' },
  { c: 'Install', q: 'Will Windows warn me when I install it?', a: 'Yes. The installer is unsigned, so Windows SmartScreen shows an unknown publisher warning until a code-signing certificate exists. The Download section says exactly what to click.' },
  { c: 'Install', q: 'Does it update itself?', a: 'The installed version looks for a new release on GitHub shortly after it starts and every 6 hours, downloads it in the background and installs it when you quit PrismTB. The portable file does not update itself.' },
  { c: 'Install', q: 'Is it free?', a: 'Yes. It is free, and the source is on GitHub.' },
  { c: 'Safety', q: 'What if it crashes? Will I lose my taskbar?', a: 'No. It writes down every change it makes, and the next launch undoes any leftover change first. If you never start it again, signing out or restarting Windows brings the stock taskbar back. Quitting PrismTB brings it straight back on every monitor.' },
  { c: 'Safety', q: 'Does it send my data anywhere?', a: 'Only the weather asks Open-Meteo, using the city text you type plus the partial text for suggestions. Nothing else leaves your PC. There are no accounts and no analytics.' },
  { c: 'Safety', q: 'Does it work on Windows 11?', a: 'It is tested on Windows 10 only. Windows 11 has a different taskbar inside, so hiding the stock one and the ^ button are the parts most likely to differ.' },
  { c: 'Using it', q: 'Does it use much CPU or memory?', a: 'In testing the CPU sat near zero when idle. It checks your open windows and the CPU and RAM numbers every 2 seconds and the playing track every 8. It is built with Electron, so memory is roughly 110 MB with one bar and 140 MB with two.' },
  { c: 'Using it', q: 'Can I choose which apps are on the dock?', a: 'Yes. Right-click a tile to pin, unpin or move it, or use the dock editor in Settings to add any app with its real icon.' },
  { c: 'Using it', q: 'Where do I report a bug or ask for something?', a: 'On GitHub, under Issues. Please say which Windows version you use and how many monitors, because most problems with a taskbar depend on those two things.' },
  { c: 'Monitors', q: 'Do I get a bar on every monitor?', a: 'By default, yes: one bar per monitor, and each extra bar costs roughly 25 MB of memory. Set Show bar on to Main only and your other monitors keep their normal taskbar.' },
  { c: 'Monitors', q: 'Do windows slide under the bar?', a: 'No. PrismTB reserves its own strip at the bottom of each screen, so maximized windows stop above it. You can turn that off in Settings if you prefer.' },
]

function Item({ item, open, onToggle, id }) {
  return (
    <div className={'faq-item' + (open ? ' open' : '')}>
      <h3>
        <button type="button" id={id + '-q'} aria-expanded={open} aria-controls={id + '-a'} onClick={onToggle}>
          <span className="faq-q">{item.q}</span>
          <span className="faq-ico" aria-hidden="true"><i /><i /></span>
        </button>
      </h3>
      <div className="faq-a" id={id + '-a'} role="region" aria-labelledby={id + '-q'}>
        <div><p>{item.a}</p></div>
      </div>
    </div>
  )
}

export default function Faq() {
  const base = useId()
  const [cat, setCat] = useState('All')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(() => new Set([0]))
  const searchRef = useRef(null)

  const shown = useMemo(() => {
    const t = query.trim().toLowerCase()
    return QA.map((item, i) => ({ item, i })).filter(({ item }) => (cat === 'All' || item.c === cat) && (!t || (item.q + ' ' + item.a).toLowerCase().includes(t)))
  }, [cat, query])

  const toggle = (i) => setOpen((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const reset = () => { setQuery(''); setCat('All'); if (searchRef.current) searchRef.current.focus() }

  return (
    <section id="faq" className="s-section">
      <div className="faq">
      <div className="faq-side">
        <h2>Questions, answered.</h2>
        <p className="faq-lead">Short answers, with the honest parts left in.</p>
        <label className="faq-search">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <span className="faq-sr">Search the questions</span>
          <input ref={searchRef} type="search" placeholder="Search the questions" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </label>
        <div className="faq-cats" role="group" aria-label="Filter by topic">
          {CATS.map((c) => <button key={c} type="button" aria-pressed={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        <p className="faq-more">Still stuck? <a href={`${SITE.repo}/issues`}>Ask on GitHub</a></p>
      </div>

      <div className="faq-list" aria-live="polite">
        {shown.map(({ item, i }) => <Item key={item.q} id={base + i} item={item} open={open.has(i)} onToggle={() => toggle(i)} />)}
        {!shown.length && (
          <div className="faq-empty">
            <b>No answer for that yet.</b>
            <p>Try a shorter word, or ask on GitHub and it may become a question here.</p>
            <div><button type="button" onClick={reset}>Clear search</button> <a href={`${SITE.repo}/issues`}>Ask on GitHub</a></div>
          </div>
        )}
      </div>
      </div>
    </section>
  )
}
