// QA for the bar's self-healing (electron/selfheal.cjs), with fake windows: no real window, taskbar or shortcut is touched.
// Usage: node scripts/qa-selfheal.cjs
const fs = require('fs')
const os = require('os')
const path = require('path')
const { createSelfHeal, RESCUE_KEYS } = require('../electron/selfheal.cjs')

const results = []
const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// A fake bar window. paint: 'ok' draws something, 'blank' draws nothing; page: 'ok' answers, 'dead' rejects.
function fakeWindow({ paint = 'ok', page = 'ok', visible = true, state = 'visible' } = {}) {
  const w = {
    paint, page, state, destroyed: false, quietClose: false,
    isDestroyed: () => w.destroyed, destroy: () => { w.destroyed = true }, isVisible: () => visible,
    getBounds: () => ({ x: 0, y: 560, width: 400, height: 520 }),
    webContents: {
      executeJavaScript: () => (w.page === 'ok' ? Promise.resolve(w.state) : Promise.reject(new Error('gone'))),
      capturePage: async () => {
        const buf = Buffer.alloc(400 * 70 * 4) // BGRA, all transparent
        if (w.paint === 'ok') for (let i = 3; i < buf.length; i += 4 * 3) buf[i] = 255 // some opaque pixels
        return { toBitmap: () => buf }
      },
    },
  }
  return w
}

function rig(opts = {}) {
  const logFile = path.join(os.tmpdir(), 'selfheal-test-' + Date.now() + '-' + Math.random().toString(16).slice(2) + '.log')
  let t = 1000000
  const calls = { syncBars: 0, release: 0, pin: 0, restore: 0, quit: 0, health: [], stuck: 0 }
  const barWindows = new Map(opts.windows || [[1, fakeWindow()]])
  const handlers = {}
  const app = { on: (ev, fn) => { (handlers['app:' + ev] ||= []).push(fn) }, quit: () => { calls.quit++ } }
  const powerMonitor = { on: (ev, fn) => { (handlers['power:' + ev] ||= []).push(fn) } }
  const registered = []
  const globalShortcut = { register: (k, fn) => { registered.push([k, fn]); return true }, unregisterAll: () => { calls.unregistered = true } }
  const heal = createSelfHeal({
    app, powerMonitor, globalShortcut, barWindows,
    appbar: { release: () => { calls.release++ } },
    syncBars: () => { calls.syncBars++ }, schedulePin: () => { calls.pin++ }, restoreTaskbar: () => { calls.restore++ },
    onHealth: (ok) => calls.health.push(ok), onStuck: () => { calls.stuck++ },
    logFile, now: () => t, recheckMs: 20, wakeMs: 20, everyMs: 50, firstChecks: [], ...(opts.deps || {}),
  })
  return { heal, calls, barWindows, handlers, registered, logFile, advance: (ms) => { t += ms } }
}

;(async () => {
  await test('a healthy bar (answers and draws) is left alone and reported healthy once', async () => { const r = rig(); await r.heal.checkBars('t'); await r.heal.checkBars('t'); return r.calls.syncBars === 0 && r.barWindows.size === 1 && r.calls.health.join() === 'true' })

  await test('a page that stops answering: reported unhealthy at once, rebuilt after the second failed check', async () => {
    const r = rig({ windows: [[1, fakeWindow({ page: 'dead' })]] })
    await r.heal.checkBars('t')
    const first = r.calls.syncBars === 0 && r.calls.health.join() === 'false'
    await wait(60) // the scheduled re-check runs
    return first && r.calls.syncBars === 1 && r.calls.release === 1 && r.calls.pin === 1
  })

  await test('a bar that draws nothing is rebuilt only after two checks in a row', async () => {
    const r = rig({ windows: [[1, fakeWindow({ paint: 'blank' })]] })
    await r.heal.checkBars('t')
    const afterFirst = r.calls.syncBars
    await wait(60)
    return afterFirst === 0 && r.calls.syncBars === 1
  })

  await test('a bar that was blank once and then draws again is not rebuilt, and is healthy again', async () => {
    const w = fakeWindow({ paint: 'blank' })
    const r = rig({ windows: [[1, w]] })
    await r.heal.checkBars('t'); w.paint = 'ok'; await wait(60); await r.heal.checkBars('t')
    return r.calls.syncBars === 0 && r.calls.health.join() === 'false,true'
  })

  await test('a new bar gets time to draw: blank while young is "not healthy" but never rebuilt', async () => {
    const w = fakeWindow({ paint: 'blank' }); w.__born = 1000000
    const r = rig({ windows: [[1, w]] })
    for (let i = 0; i < 4; i++) { await r.heal.checkBars('t'); await wait(30) }
    const young = r.calls.syncBars === 0 && r.calls.health.join() === 'false'
    r.advance(16000); await r.heal.checkBars('t'); await wait(60)
    return young && r.calls.syncBars === 1
  })

  await test('a slow check is not run twice at once', async () => {
    let calls = 0
    const w = fakeWindow(); w.webContents.executeJavaScript = () => { calls++; return new Promise((res) => setTimeout(() => res('visible'), 40)) }
    const r = rig({ windows: [[1, w]] })
    await Promise.all([r.heal.checkBars('a'), r.heal.checkBars('b')])
    return calls === 1
  })

  await test('a page that never answers times out (answerMs) instead of hanging the checks', async () => {
    const w = fakeWindow(); w.webContents.executeJavaScript = () => new Promise(() => {})
    const r = rig({ windows: [[1, w]], deps: { answerMs: 30 } })
    await r.heal.checkBars('t')
    return r.calls.health.join() === 'false'
  })

  await test('a hidden window is not judged on its drawing', async () => { const r = rig({ windows: [[1, fakeWindow({ paint: 'blank', visible: false })]] }); await r.heal.checkBars('t'); await r.heal.checkBars('t'); return r.calls.syncBars === 0 })

  await test('a page the browser reports as hidden (covered) is not judged on its drawing', async () => { const r = rig({ windows: [[1, fakeWindow({ paint: 'blank', state: 'hidden' })]] }); await r.heal.checkBars('t'); await r.heal.checkBars('t'); await wait(60); return r.calls.syncBars === 0 })

  await test('after two rebuilds in ten minutes it stops and asks for software mode once; tries again once they are old', async () => {
    const r = rig(); const out = []
    for (let i = 0; i < 4; i++) { out.push(r.heal.rebuildBars('x' + i)); r.advance(21000) }
    const stuck = r.calls.stuck
    r.advance(600000); out.push(r.heal.rebuildBars('later'))
    return out.join() === 'true,true,false,false,true' && r.calls.syncBars === 3 && stuck === 1
  })

  await test('rebuilding makes the new bars first, then closes the old ones quietly, so PrismTB does not quit', async () => {
    const w = fakeWindow(); const r = rig({ windows: [[1, w]] })
    let oldAliveDuringSync = null
    r.heal.stop()
    const r2 = rig({ windows: [[1, w]], deps: { syncBars: () => { oldAliveDuringSync = !w.destroyed; r2.calls.syncBars++ } } })
    r2.heal.rebuildBars('t')
    return oldAliveDuringSync === true && w.quietClose === true && w.destroyed === true && r2.calls.quit === 0 && r.calls.quit === 0
  })

  await test('it never churns: a second rebuild within 20 seconds is refused, and allowed after', async () => {
    const r = rig(); const first = r.heal.rebuildBars('a'); const second = r.heal.rebuildBars('b'); r.advance(21000); const third = r.heal.rebuildBars('c')
    return first === true && second === false && third === true && r.calls.syncBars === 2
  })

  await test('every rebuild and health change is written to the log with its reason', async () => {
    const r = rig(); r.heal.rebuildBars('test reason')
    const text = fs.readFileSync(r.logFile, 'utf8'); fs.unlinkSync(r.logFile)
    return text.includes('rebuilding the bars: test reason') && text.includes('bars not healthy: test reason')
  })

  await test('the rescue shortcut is Ctrl+Alt+Shift+T and brings back the taskbar and quits', async () => {
    const r = rig(); r.heal.start()
    const reg = r.registered[0]
    if (!reg || reg[0] !== 'Control+Alt+Shift+T' || RESCUE_KEYS !== reg[0]) return false
    reg[1]()
    r.heal.stop()
    return r.calls.restore === 1 && r.calls.quit === 1
  })

  await test('the shortcut is released when PrismTB quits', async () => { const r = rig(); r.heal.start(); r.handlers['app:will-quit'].forEach((f) => f()); r.heal.stop(); return r.calls.unregistered === true })

  await test('checks run early after launch (the firstChecks schedule)', async () => {
    let n = 0
    const w = fakeWindow(); const js = w.webContents.executeJavaScript; w.webContents.executeJavaScript = () => { n++; return js() }
    const r = rig({ windows: [[1, w]], deps: { firstChecks: [5, 15, 25], everyMs: 100000 } })
    r.heal.start(); await wait(80); r.heal.stop()
    return n === 3 && r.calls.health.join() === 'true'
  })

  await test('waking the PC (and unlocking) triggers checks that rebuild a dead bar', async () => {
    const r = rig({ windows: [[1, fakeWindow({ page: 'dead' })]] }); r.heal.start()
    r.handlers['power:resume'].forEach((f) => f())
    await wait(120); r.heal.stop()
    return r.calls.syncBars === 1 && (r.handlers['power:unlock-screen'] || []).length === 1
  })

  await test('a crashed graphics process rebuilds the bars; other processes do not', async () => {
    const r = rig(); r.heal.start()
    r.handlers['app:child-process-gone'][0]({}, { type: 'Utility', reason: 'crashed' })
    await wait(30)
    const noneYet = r.calls.syncBars === 0
    r.handlers['app:child-process-gone'][0]({}, { type: 'GPU', reason: 'crashed' })
    await wait(900); r.heal.stop()
    return noneYet && r.calls.syncBars === 1
  })

  await test('the periodic check runs on its own and fixes a bar that stopped drawing', async () => {
    const r = rig({ windows: [[1, fakeWindow({ paint: 'blank' })]] }); r.heal.start()
    await wait(260); r.heal.stop()
    return r.calls.syncBars >= 1
  })

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed`)
  process.exit(fail ? 1 : 0)
})()
