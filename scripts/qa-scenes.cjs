// QA for the Gaming/Work scene helpers: GPU and ping readings, and the clipboard history.
const s = require('../electron/scenes.cjs')
const { nextScene, sceneLook, SCENES } = require('../src/scenes.js')
const results = []
const test = (n, f) => { try { results.push([n, f() === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([n, 'FAIL ' + e.message]) } }

test('nvidia-smi: one card', () => s.parseNvidia('37\r\n') === 37)
test('nvidia-smi: two cards, the busiest one', () => s.parseNvidia('12\n88\n') === 88)
test('nvidia-smi: junk or empty gives nothing', () => s.parseNvidia('No devices were found') === null && s.parseNvidia('') === null && s.parseNvidia(null) === null)
test('nvidia-smi: clamps to 0-100', () => s.parseNvidia('140') === 100)
const tp = '"(PDH-CSV 4.0)","\\\\PC\\GPU Engine(pid_1_engtype_3D)\\Utilization Percentage","\\\\PC\\GPU Engine(pid_2_engtype_3D)\\Utilization Percentage"\r\n"12/05/2026 15:00:00.123","20.5","30.1"\r\n\r\nExiting, please wait...  The command completed successfully.'
test('typeperf: 3D engines add up', () => s.parseTypeperf(tp) === 51)
test('typeperf: over 100 is capped', () => s.parseTypeperf(tp.replace('20.5', '90')) === 100)
test('typeperf: no counters gives nothing', () => s.parseTypeperf('Error: No valid counters.') === null && s.parseTypeperf('') === null)
test('ping: reads the time', () => s.parsePing('Reply from 1.1.1.1: bytes=32 time=14ms TTL=58') === 14)
test('ping: "time<1ms" counts as 1', () => s.parsePing('Reply from 127.0.0.1: bytes=32 time<1ms TTL=128') === 1)
test('ping: a timeout gives nothing', () => s.parsePing('Request timed out.') === null)

const h = s.createClipboardHistory({ max: 3, maxLen: 10 })
test('clipboard: newest first, repeats move to the front', () => { h.add('a'); h.add('b'); h.add('a'); return h.list().join() === 'a,b' })
test('clipboard: the same text twice in a row is not a change', () => h.add('a') === false)
test('clipboard: empty and non-text are ignored', () => !h.add('   ') && !h.add(null) && !h.add(42))
test('clipboard: keeps only the newest few', () => { h.add('c'); h.add('d'); return h.list().join() === 'd,c,a' })
test('clipboard: long text is cut short', () => { h.clear(); h.add('x'.repeat(50)); return h.list()[0].length === 10 })
test('clipboard: password-like text is never kept', () => { const g = s.createClipboardHistory(); return !g.add('Xk9fQ2mZp7Lr4TnB8vWs') && g.add('see you at 5') && g.list().length === 1 })
test('clipboard: text a password manager marks as sensitive is never kept', () => !s.createClipboardHistory().add('hello there', true))
test('clipboard: entries are forgotten after the time limit', () => { let t = 0; const g = s.createClipboardHistory({ ttlMs: 1000, now: () => t }); g.add('hello'); t = 1500; return g.list().length === 0 })
test('clipboard: clear empties it', () => { h.clear(); return h.list().length === 0 })

test('scenes: cycle Default -> Gaming -> Work -> Default', () => nextScene('default') === 'gaming' && nextScene('gaming') === 'work' && nextScene('work') === 'default' && nextScene('nonsense') === 'gaming')
test('scenes: Default changes nothing about the look', () => Object.keys(sceneLook('default')).length === 0)
test('scenes: Gaming wears the esports skin and hides weather', () => { const l = sceneLook('gaming', { skin: 'camo', showSystem: false }); return l.skin === 'esports' && l.showWeather === false && l.showSystem === true })
test('scenes: Work hides weather and keeps the user skin', () => { const l = sceneLook('work', { skin: 'camo' }); return l.showWeather === false && !('skin' in l) })
test('scenes: an unknown scene is Default', () => Object.keys(sceneLook('x', {})).length === 0 && SCENES.length === 3)

const fail = results.filter(([, r]) => r !== 'PASS')
results.forEach(([n, r]) => console.log(r.padEnd(5), n))
console.log(`\n${results.length - fail.length}/${results.length} passed`)
process.exit(fail.length ? 1 : 0)
