// Self-healing for the bars.
//
// The bar can stop drawing without stopping running (at login before the graphics are ready, after the screen wakes, a display
// change or a graphics reset): its windows stay in place, but nothing is painted. So the bars are checked early and often:
// right after launch (1, 2, 4, 8 and 15 s), then every 10 s. Each check says whether the bars are healthy (the page answers
// and the strip has painted pixels); the caller shows the Windows taskbar whenever they are not, and hides it again once
// they are. Two failed checks in a row rebuild the bars; if two rebuilds don't help, onStuck is called (the caller relaunches
// in software drawing mode). A global shortcut is the way out of any other trouble: it brings back the Windows taskbar and
// quits PrismTB.
//
// Everything it touches is passed in, so it can be tested with fake windows.
const fs = require('fs')

const RESCUE_KEYS = 'Control+Alt+Shift+T'
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))])

// deps: { app, powerMonitor, globalShortcut, barWindows (Map), appbar, syncBars, schedulePin, restoreTaskbar, logFile, now,
//         onHealth(ok, why), onStuck(why), firstChecks [ms], everyMs, answerMs, graceMs, recheckMs, wakeMs, maxRebuilds }
function createSelfHeal(deps) {
  const { app, powerMonitor, globalShortcut, barWindows, appbar, syncBars, schedulePin, restoreTaskbar } = deps
  const now = deps.now || (() => Date.now())
  const log = (line) => { if (deps.logFile) { try { fs.appendFileSync(deps.logFile, new Date().toISOString() + ' ' + line + '\n') } catch { /* no log */ } } }
  const graceMs = deps.graceMs ?? 15000 // a new window gets this long to draw before a blank strip counts as a failure
  let lastRebuild = -Infinity
  const recent = [] // when the last rebuilds happened, so a stubborn problem cannot make it loop
  const timers = []
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t }
  let healthy = null, fails = 0, busy = false, stuck = false

  function setHealth(ok, why) {
    if (ok === healthy) return
    healthy = ok
    log(ok ? 'bars healthy' : 'bars not healthy: ' + why)
    try { if (deps.onHealth) deps.onHealth(ok, why) } catch (e) { log('health handler failed: ' + e.message) }
  }

  function rebuildBars(why) {
    if (now() - lastRebuild < 20000) return false // never churn
    while (recent.length && now() - recent[0] > 600000) recent.shift()
    if (recent.length >= (deps.maxRebuilds ?? 2)) {
      if (!stuck) { stuck = true; log('rebuilding did not help (' + why + ')'); try { if (deps.onStuck) deps.onStuck(why) } catch { /* caller's problem */ } }
      return false
    }
    lastRebuild = now(); recent.push(now()); fails = 0
    log('rebuilding the bars: ' + why)
    setHealth(false, why)
    // The new bars are made before the old ones go, so there is never a moment with no bar window at all.
    const old = [...barWindows]
    barWindows.clear()
    syncBars()
    for (const [, w] of old) {
      w.quietClose = true
      try { appbar.release(w) } catch { /* already released */ }
      if (!w.isDestroyed()) w.destroy()
    }
    if (schedulePin) schedulePin()
    return true
  }

  // Does this bar's strip hold any painted pixel? A working bar always draws icons there.
  async function barPaints(w) {
    const b = w.getBounds()
    const img = await withTimeout(w.webContents.capturePage({ x: 0, y: Math.max(0, b.height - 70), width: b.width, height: 70 }), 5000)
    const px = img.toBitmap()
    for (let i = 3; i < px.length; i += 4 * 7) if (px[i] > 10) return true // every 7th pixel's alpha
    return false
  }

  // 'ok' | 'hidden' (hidden or covered windows stop painting by design) | 'dead' (page not answering) | 'blank'
  async function checkOne(w) {
    let shown
    try { shown = await withTimeout(w.webContents.executeJavaScript('document.visibilityState'), deps.answerMs ?? 15000) } catch { return 'dead' }
    if (w.isDestroyed() || !w.isVisible() || shown !== 'visible') return 'hidden'
    try { return (await barPaints(w)) ? 'ok' : 'blank' } catch { return 'blank' }
  }

  async function checkBars(reason) {
    if (busy) return false // a slow check is still running
    busy = true
    try {
      let bad = null, young = false
      for (const [, w] of [...barWindows]) {
        if (w.isDestroyed()) continue
        const r = await checkOne(w)
        if (r === 'ok' || r === 'hidden') continue
        bad = r === 'dead' ? 'page not answering' : 'bar drawing nothing'
        if (now() - (w.__born ?? -Infinity) < graceMs) young = true
      }
      if (!bad) { fails = 0; setHealth(true); return false }
      setHealth(false, bad + ' (' + reason + ')')
      if (young) return false // still starting up: the Windows taskbar stays until it draws
      fails++
      if (fails >= 2) return rebuildBars(bad + ' (' + reason + ')')
      later(() => checkBars('recheck'), deps.recheckMs ?? 2000)
      return false
    } finally { busy = false }
  }

  function rescue() {
    log('rescue shortcut used')
    try { restoreTaskbar() } catch { /* best effort */ }
    app.quit()
  }

  function start() {
    for (const ms of deps.firstChecks ?? [1000, 2000, 4000, 8000, 15000]) later(() => checkBars('startup'), ms)
    const t = setInterval(() => checkBars('periodic'), deps.everyMs ?? 10000)
    if (t.unref) t.unref()
    timers.push(t)
    // after the PC wakes or the screen unlocks: give Windows a moment, then check
    for (const ev of ['resume', 'unlock-screen']) powerMonitor.on(ev, () => later(() => checkBars(ev), deps.wakeMs ?? 2500))
    app.on('child-process-gone', (_e, d) => {
      log('process gone: ' + d.type + ' ' + d.reason)
      if (d.type === 'GPU') later(() => rebuildBars('graphics process gone'), 800)
    })
    try {
      if (!globalShortcut.register(RESCUE_KEYS, rescue)) log('rescue shortcut is taken by another program')
    } catch { /* no shortcut */ }
    app.on('will-quit', () => { try { globalShortcut.unregisterAll() } catch { /* gone */ } })
  }

  const stop = () => timers.forEach((t) => { clearTimeout(t); clearInterval(t) })
  return { start, stop, checkBars, rebuildBars, rescue, setHealth, isHealthy: () => healthy === true, log, RESCUE_KEYS }
}

module.exports = { createSelfHeal, RESCUE_KEYS }
