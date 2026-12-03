// Self-healing for the bars.
//
// The bar can stop drawing without stopping running (after the screen wakes, a display change or a graphics reset): its windows
// stay in place and Windows keeps the strip reserved, but nothing is painted, and with the stock taskbar hidden there is no
// taskbar at all. So the bars are checked now and then, and rebuilt if they stalled or draw nothing. A global shortcut is the
// way out of any other trouble: it brings back the Windows taskbar and quits PrismTB.
//
// Everything it touches is passed in, so it can be tested with fake windows.
const fs = require('fs')
const path = require('path')

const RESCUE_KEYS = 'Control+Alt+Shift+T'
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))])

// deps: { app, powerMonitor, globalShortcut, barWindows (Map), appbar, syncBars, schedulePin, restoreTaskbar, logFile, now }
function createSelfHeal(deps) {
  const { app, powerMonitor, globalShortcut, barWindows, appbar, syncBars, schedulePin, restoreTaskbar } = deps
  const now = deps.now || (() => Date.now())
  const log = (line) => { if (deps.logFile) { try { fs.appendFileSync(deps.logFile, new Date().toISOString() + ' ' + line + '\n') } catch { /* no log */ } } }
  let lastRebuild = -Infinity
  const recent = [] // when the last rebuilds happened, so a stubborn problem cannot make it loop
  const timers = []

  function rebuildBars(why) {
    if (now() - lastRebuild < 20000) return false // never churn
    while (recent.length && now() - recent[0] > 600000) recent.shift()
    if (recent.length >= 3) { log('not rebuilding again: three rebuilds in ten minutes did not help (' + why + ')'); return false }
    lastRebuild = now(); recent.push(now())
    log('rebuilding the bars: ' + why)
    for (const [id, w] of [...barWindows]) {
      try { appbar.release(w) } catch { /* already released */ }
      w.quietClose = true
      if (!w.isDestroyed()) w.destroy()
      barWindows.delete(id)
    }
    syncBars()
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

  async function checkBars(reason) {
    for (const [, w] of barWindows) {
      if (w.isDestroyed()) continue
      // 1. is the page alive at all? (the answer also says whether the page is shown: a window that is hidden or covered stops painting by design)
      let shown
      try { shown = await withTimeout(w.webContents.executeJavaScript('document.visibilityState'), 4000) } catch { return rebuildBars('page not answering (' + reason + ')') }
      // 2. is it painting?
      if (!w.isVisible() || shown !== 'visible') continue
      try {
        if (!(await barPaints(w))) {
          w.__blank = (w.__blank || 0) + 1
          if (w.__blank >= 2) return rebuildBars('bar drawing nothing (' + reason + ')') // two checks in a row: a passing moment is ignored
          timers.push(setTimeout(() => checkBars('recheck'), deps.recheckMs ?? 4000))
        } else w.__blank = 0
      } catch {
        w.__blank = (w.__blank || 0) + 1
        if (w.__blank >= 3) return rebuildBars('capture failing (' + reason + ')')
      }
    }
    return false
  }

  function rescue() {
    log('rescue shortcut used')
    try { restoreTaskbar() } catch { /* best effort */ }
    app.quit()
  }

  function start() {
    const every = deps.everyMs ?? 30000
    const t = setInterval(() => checkBars('periodic'), every)
    if (t.unref) t.unref()
    timers.push(t)
    // after the PC wakes or the screen unlocks: give Windows a moment, then check
    for (const ev of ['resume', 'unlock-screen']) powerMonitor.on(ev, () => timers.push(setTimeout(() => checkBars(ev), deps.wakeMs ?? 2500)))
    app.on('child-process-gone', (_e, d) => {
      log('process gone: ' + d.type + ' ' + d.reason)
      if (d.type === 'GPU') timers.push(setTimeout(() => rebuildBars('graphics process gone'), 800))
    })
    try {
      if (!globalShortcut.register(RESCUE_KEYS, rescue)) log('rescue shortcut is taken by another program')
    } catch { /* no shortcut */ }
    app.on('will-quit', () => { try { globalShortcut.unregisterAll() } catch { /* gone */ } })
  }

  const stop = () => timers.forEach((t) => { clearTimeout(t); clearInterval(t) })
  return { start, stop, checkBars, rebuildBars, rescue, RESCUE_KEYS }
}

module.exports = { createSelfHeal, RESCUE_KEYS }
