// QA for the colour wheel's colour maths (the pointer part is covered by qa-buttons).
const { hexToHsv, hsvToHex } = require('../src/colors.js')
const results = []
const test = (n, f) => { try { results.push([n, f() === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([n, 'FAIL ' + e.message]) } }
test('primary colours round-trip', () => ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#39ff88', '#7cc4ff', '#ff2bd6'].every((c) => hsvToHex(hexToHsv(c)) === c))
test('red is hue 0, green 120, blue 240', () => { const h = (c) => Math.round(hexToHsv(c).h); return h('#ff0000') === 0 && h('#00ff00') === 120 && h('#0000ff') === 240 })
test('white has no saturation, black no brightness', () => hexToHsv('#ffffff').s === 0 && hexToHsv('#000000').v === 0)
test('half brightness halves the colour', () => hsvToHex({ h: 0, s: 1, v: 0.5 }) === '#800000')
test('no saturation is grey whatever the hue', () => hsvToHex({ h: 200, s: 0, v: 1 }) === '#ffffff')
test('junk gives a safe white instead of throwing', () => { const x = hexToHsv('nope'); return x.s === 0 && x.v === 1 })
test('works without the leading #', () => hsvToHex(hexToHsv('39ff88')) === '#39ff88')
const fail = results.filter(([, r]) => r !== 'PASS')
results.forEach(([n, r]) => console.log(r.padEnd(5), n)); console.log(`\n${results.length - fail.length}/${results.length} passed`); process.exit(fail.length ? 1 : 0)
