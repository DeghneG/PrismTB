// QA for the Start/Search box's extra commands (src/quick.js): timers, units, currency. Plain node, no Electron.
// Usage: node scripts/qa-quick.cjs
const results = []
const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 110)]) } }

;(async () => {
  const Q = await import('../src/quick.js')
  const { parseTimer, parseDuration, convertUnits, parseCurrency, convertCurrency, parseNumber, fmtClock, fmtDuration } = Q

  // ---- numbers ----
  await test('numbers: 1,000.5 / 1.000,5 / 2,5 / plain', async () => parseNumber('1,000.5') === 1000.5 && parseNumber('1.000,5') === 1000.5 && parseNumber('2,5') === 2.5 && parseNumber('1,000') === 1000 && parseNumber('42') === 42 && parseNumber('-3.5') === -3.5)
  await test('numbers: junk is refused', async () => parseNumber('abc') === null && parseNumber('') === null && parseNumber('.') === null && parseNumber('1..2.3,4') !== 7)

  // ---- timers ----
  const tm = (q) => { const r = parseTimer(q); return r ? r.ms : null }
  await test('timer 5m = 5 minutes', async () => tm('timer 5m') === 300000)
  await test('timer 90s, 1h, 1h30m, 25 min, 2 hours 5 minutes', async () => tm('timer 90s') === 90000 && tm('timer 1h') === 3600000 && tm('timer 1h30m') === 5400000 && tm('timer 25 min') === 1500000 && tm('timer 2 hours 5 minutes') === 7500000)
  await test('a bare number is minutes; 1:30 is minutes:seconds', async () => tm('timer 5') === 300000 && tm('timer 1:30') === 90000 && tm('timer 0.5') === 30000)
  await test('wording: "set a timer for 10 minutes", "5m timer", "Timer  5M"', async () => tm('set a timer for 10 minutes') === 600000 && tm('5m timer') === 300000 && tm('Timer  5M') === 300000 && tm('timer for 1 hour and 30 minutes') === 5400000)
  await test('a name after the duration is kept: "timer 10m pasta"', async () => { const r = parseTimer('timer 10m pasta'); return r.ms === 600000 && r.name === 'pasta' })
  await test('too short, too long or nonsense is not a timer', async () => tm('timer 0s') === null && tm('timer 25h') === null && tm('timer') === null && tm('timer abc') === null && tm('timer 5 parsecs') === null && tm('timer -5m') === null)
  await test('ordinary searches are not timers ("timer app", "chrome", "5m")', async () => tm('timer app') === null && tm('chrome') === null && tm('5m') === null && tm('timers') === null)
  await test('clock text: 4:32, 1:02:03, 0:00 and rounding up', async () => fmtClock(272000) === '4:32' && fmtClock(3723000) === '1:02:03' && fmtClock(0) === '0:00' && fmtClock(1) === '0:01' && fmtDuration(5400000) === '1 h 30 min' && fmtDuration(90000) === '1 min 30 s')

  // ---- units ----
  const cu = (q) => { const r = convertUnits(q); return r ? r.text : null }
  await test('length: 10 km in miles', async () => cu('10 km in miles') === '10 km = 6.21371 mi')
  await test('length: 10km to mi (no space), 6 ft in cm, 5 in to mm', async () => cu('10km to mi') === '10 km = 6.21371 mi' && cu('6 ft in cm') === '6 ft = 182.88 cm' && cu('5 in to mm') === '5 in = 127 mm')
  await test('mass: 70 kg in lbs, 1 lb to oz, 200 g to oz', async () => cu('70 kg in lbs') === '70 kg = 154.324 lb' && cu('1 lb to oz') === '1 lb = 16 oz' && cu('200 g to oz') === '200 g = 7.05479 oz')
  await test('temperature: 100 c to f, 32 f in c, 0 c to k, 72°F in °C', async () => cu('100 c to f') === '100 °C = 212 °F' && cu('32 f in c') === '32 °F = 0 °C' && cu('0 c to k') === '0 °C = 273.15 K' && cu('72°f in °c') === '72 °F = 22.2222 °C')
  await test('temperature: below absolute zero is refused', async () => cu('-300 c to f') === null)
  await test('volume and speed: 1 gal to l, 2 cups in ml, 100 km/h to mph', async () => cu('1 gal to l') === '1 gal = 3.78541 L' && cu('2 cups in ml') === '2 cup = 473.176 ml' && cu('100 km/h to mph') === '100 km/h = 62.1371 mph')
  await test('data: 1 gb to mb, 1 gib in mib, 2048 kb to mb', async () => cu('1 gb to mb') === '1 GB = 1,000 MB' && cu('1 gib in mib') === '1 GiB = 1,024 MiB' && cu('2048 kb to mb') === '2,048 kB = 2.048 MB')
  await test('time: 2 hours in minutes, 90 min to h, 1 week to days', async () => cu('2 hours in minutes') === '2 h = 120 min' && cu('90 min to h') === '90 min = 1.5 h' && cu('1 week to days') === '1 wk = 7 d')
  await test('big and small numbers read well', async () => cu('1 mi to mm') === '1 mi = 1,609,344 mm' && cu('1 mm to km') === '1 mm = 0.000001 km')
  await test('comma decimals: 2,5 km to m', async () => cu('2,5 km to m') === '2.5 km = 2,500 m')
  await test('mixing kinds is refused: 5 kg to km, 5 c to kg, 10 usd to km', async () => cu('5 kg to km') === null && cu('5 c to kg') === null && cu('10 usd to km') === null)
  await test('not conversions: sums, apps, plain words', async () => cu('12*7') === null && cu('chrome') === null && cu('5 km') === null && cu('km to mi') === null && cu('to mi') === null)

  // ---- currency ----
  const pc = (q) => { const r = parseCurrency(q); return r ? `${r.amount} ${r.from}>${r.to}` : null }
  await test('currency: 5 usd to eur, 5usd in php, $5 to eur, 100 euros to dollars', async () => pc('5 usd to eur') === '5 USD>EUR' && pc('5usd in php') === '5 USD>PHP' && pc('$5 to eur') === '5 USD>EUR' && pc('100 euros to dollars') === '100 EUR>USD')
  await test('currency: symbols and words (£, €, ₱, yen, pesos)', async () => pc('£20 in usd') === '20 GBP>USD' && pc('€1,000.50 to php') === '1000.5 EUR>PHP' && pc('₱500 to usd') === '500 PHP>USD' && pc('1000 yen to usd') === '1000 JPY>USD' && pc('100 pesos to eur') === '100 PHP>EUR')
  await test('currency: same currency, unknown codes, missing parts are refused', async () => pc('5 usd to usd') === null && pc('5 xyz to eur') === null && pc('5 usd') === null && pc('usd to eur') === null && pc('chrome') === null)
  await test('currency vs units: "10 pounds to kg" is a unit, "10 pounds to usd" is money', async () => cu('10 pounds to kg') === '10 lb = 4.53592 kg' && cu('10 pounds to usd') === null && pc('10 pounds to usd') === '10 GBP>USD')
  const rates = { USD: 1, EUR: 0.5, PHP: 50, JPY: 100 }
  await test('currency maths: 10 usd to eur = 5, via any pair (php to eur), rounded to 2 places', async () => {
    const a = convertCurrency({ amount: 10, from: 'USD', to: 'EUR' }, rates), b = convertCurrency({ amount: 500, from: 'PHP', to: 'EUR' }, rates), c = convertCurrency({ amount: 1, from: 'USD', to: 'JPY' }, rates)
    return a.text === '10.00 USD = 5.00 EUR' && a.value === '5.00' && b.text === '500.00 PHP = 5.00 EUR' && c.text === '1.00 USD = 100 JPY'
  })
  await test('currency maths: no rates, or a currency missing from them, gives nothing', async () => convertCurrency({ amount: 1, from: 'USD', to: 'EUR' }, null) === null && convertCurrency({ amount: 1, from: 'USD', to: 'GBP' }, rates) === null)

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed`)
  process.exit(fail ? 1 : 0)
})()
