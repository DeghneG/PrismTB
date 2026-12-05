// QA for the countdown timers (electron/timers.cjs) and the exchange-rate cache (electron/rates.cjs), with a fake clock and a
// fake network: nothing waits, nothing goes online. Usage: node scripts/qa-timers.cjs
const fs = require('fs'), os = require('os'), path = require('path')
const { createTimers } = require('../electron/timers.cjs')
const { createRates } = require('../electron/rates.cjs')
const results = []
const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 110)]) } }

// a clock we move by hand, with timeouts that fire when it passes them
function clock() {
  let t = 1000000; const pending = new Map(); let n = 0
  return {
    now: () => t,
    setTimer: (fn, ms) => { const id = ++n; pending.set(id, { at: t + ms, fn }); return id },
    clearTimer: (id) => { pending.delete(id) },
    advance(ms) { t += ms; for (const [id, p] of [...pending]) if (p.at <= t) { pending.delete(id); p.fn() } },
    waiting: () => pending.size,
  }
}
function rig() {
  const c = clock(); const done = [], changes = []
  const timers = createTimers({ ...c, onDone: (x) => done.push(x), onChange: (l) => changes.push(l.map((x) => x.id)) })
  return { c, done, changes, timers }
}

;(async () => {
  await test('a timer is listed with when it ends', async () => { const r = rig(); const id = r.timers.start(300000, 'tea'); const l = r.timers.list(); return id === 1 && l.length === 1 && l[0].label === 'tea' && l[0].endsAt === r.c.now() + 300000 })
  await test('it finishes once, on time, and leaves the list', async () => {
    const r = rig(); r.timers.start(5000, 'x'); r.c.advance(4999)
    const early = r.done.length; r.c.advance(1)
    return early === 0 && r.done.length === 1 && r.done[0].label === 'x' && r.timers.list().length === 0
  })
  await test('the list changes when a timer starts, is cancelled and finishes', async () => {
    const r = rig(); const a = r.timers.start(5000); r.timers.start(9000); r.timers.cancel(a); r.c.advance(9000)
    return JSON.stringify(r.changes) === '[[1],[1,2],[2],[]]'
  })
  await test('the soonest timer is listed first', async () => { const r = rig(); r.timers.start(9000, 'late'); r.timers.start(2000, 'soon'); return r.timers.list().map((x) => x.label).join() === 'soon,late' })
  await test('cancelling stops it: no chime, and the clock has nothing left to wait for', async () => {
    const r = rig(); const id = r.timers.start(5000); const ok = r.timers.cancel(id); r.c.advance(10000)
    return ok === true && r.done.length === 0 && r.c.waiting() === 0
  })
  await test('cancelling twice, or an unknown id, is harmless', async () => { const r = rig(); const id = r.timers.start(5000); return r.timers.cancel(id) === true && r.timers.cancel(id) === false && r.timers.cancel(99) === false && r.timers.cancel('x') === false })
  await test('too short, too long or not a number is refused', async () => { const r = rig(); return r.timers.start(999) === null && r.timers.start(24 * 3600 * 1000 + 1) === null && r.timers.start('abc') === null && r.timers.start(NaN) === null && r.timers.start(-5) === null && r.timers.list().length === 0 })
  await test('at most ten at once', async () => { const r = rig(); for (let i = 0; i < 10; i++) r.timers.start(5000); return r.timers.start(5000) === null && r.timers.list().length === 10 })
  await test('names are tidied: line breaks removed, length capped', async () => { const r = rig(); r.timers.start(5000, 'a\nb' + 'x'.repeat(100)); const l = r.timers.list()[0].label; return !/[\r\n]/.test(l) && l.length === 40 })
  await test('a chime that throws does not stop other timers', async () => {
    const c = clock(); let n = 0
    const t = createTimers({ ...c, onDone: () => { n++; throw new Error('no sound card') } })
    t.start(1000); t.start(2000); c.advance(2000)
    return n === 2 && t.list().length === 0
  })
  await test('stop() clears everything (quitting)', async () => { const r = rig(); r.timers.start(5000); r.timers.start(6000); r.timers.stop(); return r.timers.list().length === 0 && r.c.waiting() === 0 })

  // ---- rates ----
  const feed = (rates, extra = {}) => async () => ({ ok: true, json: async () => ({ date: '2026-12-04', rates, ...extra }) })
  const R = { EUR: 0.9, PHP: 58, JPY: 150, GBP: 0.8, AUD: 1.5, 'BAD!': 3, ZZZ: -1 }
  await test('rates: USD is added, junk entries are dropped', async () => {
    const g = createRates({ fetchFn: feed(R), file: null }); const r = await g.get()
    return r.rates.USD === 1 && r.rates.EUR === 0.9 && !('BAD!' in r.rates) && !('ZZZ' in r.rates) && r.date === '2026-12-04' && r.stale === false
  })
  await test('rates: asked only once while fresh, again after six hours', async () => {
    let calls = 0, t = 0; const fetchFn = async () => { calls++; return { ok: true, json: async () => ({ date: 'd', rates: R }) } }
    const g = createRates({ fetchFn, now: () => t, file: null })
    await g.get(); await g.get(); t = 5 * 3600 * 1000; await g.get(); const fresh = calls; t = 6 * 3600 * 1000 + 1; await g.get()
    return fresh === 1 && calls === 2
  })
  await test('rates: several asks at the same moment make one request', async () => {
    let calls = 0; const fetchFn = async () => { calls++; await new Promise((r) => setTimeout(r, 30)); return { ok: true, json: async () => ({ date: 'd', rates: R }) } }
    const g = createRates({ fetchFn, file: null }); await Promise.all([g.get(), g.get(), g.get()])
    return calls === 1
  })
  await test('rates: offline with nothing saved gives null; offline with old rates gives them marked stale', async () => {
    const down = async () => { throw new Error('offline') }
    const none = await createRates({ fetchFn: down, file: null }).get()
    let t = 0, up = true; const fetchFn = async () => { if (!up) throw new Error('offline'); return { ok: true, json: async () => ({ date: 'd', rates: R }) } }
    const g = createRates({ fetchFn, now: () => t, file: null }); await g.get(); up = false; t = 7 * 3600 * 1000
    const old = await g.get()
    return none === null && old.rates.EUR === 0.9 && old.stale === true
  })
  await test('rates: a bad answer (error status, too few rates) is ignored', async () => {
    const bad = createRates({ fetchFn: async () => ({ ok: false, status: 500, json: async () => ({}) }), file: null })
    const few = createRates({ fetchFn: feed({ EUR: 0.9 }), file: null })
    return (await bad.get()) === null && (await few.get()) === null
  })
  await test('rates: a request that hangs is given up on (timeoutMs)', async () => {
    const hang = (url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))))
    const t = Date.now(); const r = await createRates({ fetchFn: hang, timeoutMs: 80, file: null }).get()
    return r === null && Date.now() - t < 1500
  })
  await test('rates: kept on disk, so the next start needs no network', async () => {
    const file = path.join(os.tmpdir(), 'prism-rates-' + Date.now() + '.json')
    await createRates({ fetchFn: feed(R), file }).get()
    let asked = 0; const second = createRates({ fetchFn: async () => { asked++; throw new Error('should not be asked') }, file })
    const r = await second.get(); fs.unlinkSync(file)
    return asked === 0 && r.rates.PHP === 58
  })
  await test('rates: a damaged file is ignored, not fatal', async () => {
    const file = path.join(os.tmpdir(), 'prism-rates-bad-' + Date.now() + '.json'); fs.writeFileSync(file, '{not json')
    const r = await createRates({ fetchFn: feed(R), file }).get(); fs.unlinkSync(file)
    return r.rates.EUR === 0.9
  })

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed`)
  process.exit(fail ? 1 : 0)
})()
