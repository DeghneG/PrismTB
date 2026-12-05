// What the Start/Search box understands besides apps and sums: "timer 5m", "10km in miles", "5 usd to eur".
// Pure functions with no Electron or browser parts, so they can be tested on their own (scripts/qa-quick.cjs).

// ---------- numbers ----------
// "1,000.5" and "1.000,5" and "2,5" all mean what they look like.
export function parseNumber(s) {
  let t = String(s).replace(/\s+/g, '')
  if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null
  const lastComma = t.lastIndexOf(','), lastDot = t.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) t = lastComma > lastDot ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  else if (lastComma >= 0) t = /^-?\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.')
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

// A result that is easy to read: at most 6 significant digits, no trailing zeros, thousands separated.
export function fmtNumber(n) {
  if (!Number.isFinite(n)) return ''
  if (n === 0) return '0'
  const abs = Math.abs(n)
  // small numbers keep 6 significant digits (6.21371); from 1,000 up, every whole digit is kept and cents are rounded (1,609,344)
  const v = abs >= 1000 ? Math.round(n * 100) / 100 : Number(n.toPrecision(6))
  return v.toLocaleString('en-US', { maximumFractionDigits: abs >= 1000 ? 2 : 12 })
}

// ---------- timers ----------
const T_UNITS = { h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, m: 60, min: 60, mins: 60, minute: 60, minutes: 60, s: 1, sec: 1, secs: 1, second: 1, seconds: 1 }
const MAX_TIMER = 24 * 3600 * 1000

export function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const two = (x) => String(x).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`
}

export function fmtDuration(ms) {
  let s = Math.round(ms / 1000)
  const h = Math.floor(s / 3600); s -= h * 3600
  const m = Math.floor(s / 60); s -= m * 60
  return [h && h + ' h', m && m + ' min', s && s + ' s'].filter(Boolean).join(' ')
}

// "5m", "1h30m", "90s", "25 min", "1:30" (minutes:seconds), "5" (minutes). Returns milliseconds or null.
export function parseDuration(text) {
  const t = String(text).trim().toLowerCase()
  let m = /^(\d{1,3}):(\d{2})$/.exec(t)
  if (m) return finish((Number(m[1]) * 60 + Number(m[2])) * 1000)
  m = /^(\d+(?:[.,]\d+)?)$/.exec(t)
  if (m) return finish(Number(m[1].replace(',', '.')) * 60000)
  const re = /(\d+(?:[.,]\d+)?)\s*([a-z]+)/g
  let total = 0, used = 0, hit
  while ((hit = re.exec(t))) {
    const unit = T_UNITS[hit[2]]
    if (!unit) return null
    total += Number(hit[1].replace(',', '.')) * unit * 1000
    used += hit[0].length
  }
  if (!used) return null
  // everything typed has to be part of a number + unit pair
  if (t.replace(re, '').replace(/[\s,]|and/g, '') !== '') return null
  return finish(total)
}
function finish(ms) { return ms >= 1000 && ms <= MAX_TIMER ? Math.round(ms) : null }

// "timer 5m", "timer 10 min pasta", "set a timer for 1h30m", "5m timer" -> { ms, name }
export function parseTimer(q) {
  const t = String(q).trim().toLowerCase()
  let m = /^(?:set\s+(?:a\s+)?)?timer\s*(?:for\s+)?(.+)$/.exec(t)
  let rest = m ? m[1] : null
  if (!rest) { m = /^(.+?)\s+timer$/.exec(t); rest = m ? m[1] : null }
  if (!rest) return null
  // the duration is the leading part; anything after it is the timer's name
  const d = /^((?:\d+(?:[.,]\d+)?\s*[a-z]+\s*(?:and\s+|,\s*)?)+|\d{1,3}:\d{2}|\d+(?:[.,]\d+)?)(?:\s+(.+))?$/.exec(rest.trim())
  if (!d) return null
  const ms = parseDuration(d[1])
  if (ms === null) return null
  return { ms, name: (d[2] || '').trim() }
}

// ---------- units ----------
// factor = how many base units one of this is; the base is the first unit of each group.
const GROUPS = {
  length: { m: 1, mm: 0.001, cm: 0.01, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, nmi: 1852 },
  mass: { g: 1, mg: 0.001, kg: 1000, t: 1e6, oz: 28.349523125, lb: 453.59237, st: 6350.29318 },
  volume: { l: 1, ml: 0.001, cl: 0.01, gal: 3.785411784, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, floz: 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375 },
  speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, kn: 0.514444 },
  data: { b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 1024, mib: 1048576, gib: 1073741824, tib: 1099511627776 },
  time: { s: 1, ms: 0.001, min: 60, h: 3600, d: 86400, wk: 604800 },
  area: { m2: 1, cm2: 0.0001, km2: 1e6, ft2: 0.09290304, in2: 0.00064516, ac: 4046.8564224, ha: 10000 },
}
const ALIASES = {
  m: ['m', 'meter', 'meters', 'metre', 'metres'], mm: ['mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'], cm: ['cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'],
  km: ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'], in: ['in', 'inch', 'inches'], ft: ['ft', 'foot', 'feet'], yd: ['yd', 'yard', 'yards'], mi: ['mi', 'mile', 'miles'], nmi: ['nmi'],
  g: ['g', 'gram', 'grams'], mg: ['mg'], kg: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms'], t: ['tonne', 'tonnes'], oz: ['oz', 'ounce', 'ounces'], lb: ['lb', 'lbs', 'pound', 'pounds'], st: ['stone'],
  l: ['l', 'liter', 'liters', 'litre', 'litres'], ml: ['ml', 'milliliter', 'milliliters'], cl: ['cl'], gal: ['gal', 'gallon', 'gallons'], qt: ['qt', 'quart', 'quarts'], pt: ['pt', 'pint', 'pints'], cup: ['cup', 'cups'],
  floz: ['floz', 'fl oz'], tbsp: ['tbsp', 'tablespoon', 'tablespoons'], tsp: ['tsp', 'teaspoon', 'teaspoons'],
  'm/s': ['m/s'], 'km/h': ['km/h', 'kph', 'kmh', 'kmph'], mph: ['mph'], kn: ['kn', 'knot', 'knots'],
  b: ['byte', 'bytes'], kb: ['kb', 'kilobyte', 'kilobytes'], mb: ['mb', 'megabyte', 'megabytes'], gb: ['gb', 'gigabyte', 'gigabytes'], tb: ['tb', 'terabyte', 'terabytes'], kib: ['kib'], mib: ['mib'], gib: ['gib'], tib: ['tib'],
  ms: ['ms', 'millisecond', 'milliseconds'], s: ['s', 'sec', 'secs', 'second', 'seconds'], min: ['min', 'mins', 'minute', 'minutes'], h: ['h', 'hr', 'hrs', 'hour', 'hours'], d: ['day', 'days'], wk: ['wk', 'week', 'weeks'],
  m2: ['m2', 'm²', 'sqm'], cm2: ['cm2', 'cm²'], km2: ['km2', 'km²'], ft2: ['ft2', 'ft²', 'sqft'], in2: ['in2', 'in²'], ac: ['ac', 'acre', 'acres'], ha: ['ha', 'hectare', 'hectares'],
}
const TEMPS = { c: ['c', '°c', 'celsius', 'degc'], f: ['f', '°f', 'fahrenheit', 'degf'], k: ['k', 'kelvin'] }
const LOOKUP = new Map()
for (const [unit, names] of Object.entries(ALIASES)) for (const n of names) LOOKUP.set(n, unit)
const TEMP_LOOKUP = new Map()
for (const [unit, names] of Object.entries(TEMPS)) for (const n of names) TEMP_LOOKUP.set(n, unit)
const groupOf = (unit) => Object.keys(GROUPS).find((g) => unit in GROUPS[g]) || null
// "ms" is a time unit and "mb"/"kb"... data, but "b" alone would clash with everything: only the long word "byte(s)" means bytes.
// "m" is metres; "min" is minutes; "t" has to be written "tonne".

const UNIT_RE = /^(-?[\d.,]+)\s*([a-z°²µ/ ]+?)\s+(?:in|to|into|as)\s+([a-z°²µ/ ]+)$/

const TEMP_NAME = { c: '°C', f: '°F', k: 'K' }
const toKelvin = (v, u) => (u === 'c' ? v + 273.15 : u === 'f' ? (v - 32) * 5 / 9 + 273.15 : v)
const fromKelvin = (v, u) => (u === 'c' ? v - 273.15 : u === 'f' ? (v - 273.15) * 9 / 5 + 32 : v)

// "10km in miles" -> { value, text: "10 km = 6.2137 mi" }, or null when it isn't a conversion between units of one kind.
export function convertUnits(q) {
  const m = UNIT_RE.exec(String(q).trim().toLowerCase())
  if (!m) return null
  const n = parseNumber(m[1])
  if (n === null) return null
  const a = m[2].trim(), b = m[3].trim()
  const ta = TEMP_LOOKUP.get(a), tb = TEMP_LOOKUP.get(b)
  if (ta && tb) {
    const out = fromKelvin(toKelvin(n, ta), tb)
    if (toKelvin(n, ta) < 0) return null
    return { value: fmtNumber(out), text: `${fmtNumber(n)} ${TEMP_NAME[ta]} = ${fmtNumber(out)} ${TEMP_NAME[tb]}` }
  }
  const ua = LOOKUP.get(a), ub = LOOKUP.get(b)
  if (!ua || !ub) return null
  const g = groupOf(ua)
  if (!g || g !== groupOf(ub)) return null
  const out = (n * GROUPS[g][ua]) / GROUPS[g][ub]
  const pretty = (u) => ({ l: 'L', kb: 'kB', mb: 'MB', gb: 'GB', tb: 'TB', kib: 'KiB', mib: 'MiB', gib: 'GiB', tib: 'TiB', floz: 'fl oz', m2: 'm²', cm2: 'cm²', km2: 'km²', ft2: 'ft²', in2: 'in²', b: 'bytes', t: 't', 'km/h': 'km/h' }[u] || u)
  return { value: fmtNumber(out), text: `${fmtNumber(n)} ${pretty(ua)} = ${fmtNumber(out)} ${pretty(ub)}` }
}

// ---------- currency ----------
// The 30-odd currencies the free European Central Bank feed carries, plus the dollar-style words people type.
export const CURRENCIES = new Set('USD EUR GBP JPY AUD CAD CHF CNY HKD NZD SEK KRW SGD NOK MXN INR BRL ZAR TRY PLN THB IDR HUF CZK ILS DKK PHP AED MYR RON BGN ISK'.split(' '))
const SYMBOLS = { $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₱': 'PHP', '₹': 'INR', '₩': 'KRW' }
const WORDS = { dollar: 'USD', dollars: 'USD', usd: 'USD', euro: 'EUR', euros: 'EUR', peso: 'PHP', pesos: 'PHP', yen: 'JPY', rupee: 'INR', rupees: 'INR', pound: 'GBP', pounds: 'GBP', quid: 'GBP' }
const code = (t) => {
  const s = String(t).trim().toLowerCase()
  if (SYMBOLS[s]) return SYMBOLS[s]
  if (WORDS[s]) return WORDS[s]
  const up = s.toUpperCase()
  return CURRENCIES.has(up) ? up : null
}

// "5 usd to eur", "$5 in php", "100 euros to dollars" -> { amount, from, to } or null.
export function parseCurrency(q) {
  const t = String(q).trim()
  let m = /^([$€£¥₱₹₩])\s*(-?[\d.,]+)\s+(?:in|to|into)\s+([a-z]+)$/i.exec(t)
  let amount, from, to
  if (m) { amount = parseNumber(m[2]); from = SYMBOLS[m[1]]; to = code(m[3]) }
  else {
    m = /^(-?[\d.,]+)\s*([a-z$€£¥₱₹₩]+)\s+(?:in|to|into)\s+([a-z$€£¥₱₹₩]+)$/i.exec(t)
    if (!m) return null
    amount = parseNumber(m[1]); from = code(m[2]); to = code(m[3])
  }
  if (amount === null || !from || !to || from === to) return null
  return { amount, from, to }
}

// rates: { USD: 1, EUR: 0.92, ... } (units of that currency per 1 USD). Returns { value, text } or null.
export function convertCurrency(p, rates) {
  if (!p || !rates || !(p.from in rates) || !(p.to in rates)) return null
  const out = (p.amount * rates[p.to]) / rates[p.from]
  const money = (x, c) => { const d = ['JPY', 'KRW', 'IDR', 'HUF'].includes(c) ? 0 : 2; return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) } // yen, won, rupiah and forint have no cents
  return { value: money(out, p.to).replace(/,/g, ''), text: `${money(p.amount, p.from)} ${p.from} = ${money(out, p.to)} ${p.to}` }
}
