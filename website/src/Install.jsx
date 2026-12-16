import { useState } from 'react'
import { SITE, releaseUrl } from './site.config.js'
import { Check, Down, Github } from './icons.jsx'
import './install.css'

// A teaching section: which file to take, then every click from the download to a running bar.
// Every fact here repeats one already stated elsewhere on the page or true in the app (FAQ, Safe section, PRODUCT notes).
const WAYS = {
  installer: { label: 'Installer', file: SITE.installer.file, size: SITE.installer.size, blurb: 'Installs for your user only. No admin rights needed.' },
  portable: { label: 'Portable', file: SITE.portable.file, size: SITE.portable.size, blurb: 'One file you run from anywhere. Nothing to install.' },
}

// What Windows shows for an unsigned app, redrawn so it can be practised. The wording is Windows' own.
function SmartScreen({ file }) {
  const [more, setMore] = useState(false)
  const [ran, setRan] = useState(false)
  return (
    <figure className="inst-ss" aria-label="What Windows SmartScreen shows, redrawn so you can practise the clicks">
      <div className="inst-ss-win">
        <h4>Windows protected your PC</h4>
        <p>Microsoft Defender SmartScreen prevented an unrecognized app from starting. Running this app might put your PC at risk.</p>
        {more && (
          <dl className="inst-ss-meta">
            <div><dt>App:</dt><dd>{file}</dd></div>
            <div><dt>Publisher:</dt><dd>Unknown publisher</dd></div>
          </dl>
        )}
        {!more && (
          <button type="button" className="inst-ss-link inst-hot" onClick={() => setMore(true)}>More info</button>
        )}
        <div className="inst-ss-actions">
          {more && !ran && <button type="button" className="inst-ss-btn inst-hot" onClick={() => setRan(true)}>Run anyway</button>}
          {ran && <span className="inst-ss-done"><Check width="18" height="18" />The installer opens</span>}
          {!ran && <button type="button" className="inst-ss-btn" onClick={() => { setMore(false); setRan(false) }} aria-label="Don't run (this practice dialog starts over)">Don&rsquo;t run</button>}
        </div>
      </div>
      <figcaption>
        {!more && 'Try it: click More info.'}
        {more && !ran && 'Now Run anyway appears. Click it.'}
        {ran && 'That is all. '}
        {ran && <button type="button" className="inst-again" onClick={() => { setMore(false); setRan(false) }}>Practise again</button>}
      </figcaption>
    </figure>
  )
}

export default function Install() {
  const [way, setWay] = useState('installer')
  const w = WAYS[way]
  const href = releaseUrl(w.file)
  const published = SITE.releasePublished

  return (
    <section id="install" className="s-section">
      <div className="inst">
        <div className="inst-side">
          <h2>How to install.</h2>
          <p className="inst-lead">About a minute. No account.</p>

          <div className="inst-pick" role="radiogroup" aria-label="Which file">
            {Object.entries(WAYS).map(([key, v]) => (
              <button key={key} type="button" role="radio" aria-checked={way === key} className={way === key ? 'on' : ''} onClick={() => setWay(key)}>
                <b>{v.label}</b>
                <span>{v.blurb}</span>
              </button>
            ))}
          </div>

          <div className="inst-get">
            <a className="s-btn s-btn-primary" href={href}><Down />{published ? 'Download ' + w.label.toLowerCase() : 'Get it on GitHub'}</a>
            <span className="s-mute inst-file">{w.file} · {w.size}</span>
          </div>
          <p className="inst-fine">Windows 10, 64-bit. Free. <a href={SITE.repo}><Github width="16" height="16" />Read the source first</a></p>
        </div>

        <div className="inst-main">
          <ol className="inst-steps" key={way}>
            <li>
              <span className="inst-n" aria-hidden="true">1</span>
              <div>
                <h3>Download {way === 'installer' ? 'the installer' : 'the portable file'}</h3>
                <p>Use the button on the left. If your browser asks about an uncommon file, choose Keep.</p>
              </div>
            </li>
            {way === 'installer' ? (
              <li>
                <span className="inst-n" aria-hidden="true">2</span>
                <div>
                  <h3>Open it</h3>
                  <p>Double-click <code>{w.file}</code>. It installs for your user only, so it needs no admin rights.</p>
                </div>
              </li>
            ) : (
              <li>
                <span className="inst-n" aria-hidden="true">2</span>
                <div>
                  <h3>Put it where you like</h3>
                  <p>Move <code>{w.file}</code> to any folder and double-click it. Nothing is installed.</p>
                </div>
              </li>
            )}
            <li>
              <span className="inst-n" aria-hidden="true">3</span>
              <div>
                <h3>Click through the SmartScreen warning</h3>
                <p>The file is unsigned, so Windows warns about an unknown publisher. Choose <b>More info</b>, then <b>Run anyway</b>.</p>
                <SmartScreen file={w.file} key={way} />
              </div>
            </li>
            <li>
              <span className="inst-n" aria-hidden="true">4</span>
              <div>
                <h3>Meet your bar</h3>
                <p>It appears at the bottom of every monitor, like the live bar on this page. Right-click a dock tile to pin an app.</p>
              </div>
            </li>
          </ol>

          <p className="inst-undo"><b>Changed your mind?</b> {way === 'installer' ? 'Uninstall it from Windows Settings, Apps.' : 'Quit PrismTB and delete the file.'} Or <a href={SITE.repo}>build it yourself</a>: <code>npm install</code>, then <code>npm run dev</code>.</p>
        </div>
      </div>
    </section>
  )
}
