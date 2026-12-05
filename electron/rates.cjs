// Exchange rates for "5 usd to eur" in the Start/Search box. The free European Central Bank feed (frankfurter.dev, no key,
// no account) is asked once for all rates against the dollar, and the answer is kept on disk for six hours.
// Only the base currency is sent, nothing about you. Free of Electron so tests can inject a fake fetch.
const fs = require('fs')

const URL = 'https://api.frankfurter.dev/v1/latest?base=USD'
const TTL = 6 * 3600 * 1000

// deps: { file, fetchFn, now, ttlMs, timeoutMs }
function createRates(deps = {}) {
  const fetchFn = deps.fetchFn || ((...a) => fetch(...a))
  const now = deps.now || (() => Date.now())
  const ttl = deps.ttlMs ?? TTL
  let cache = null, inflight = null
  try { if (deps.file) cache = JSON.parse(fs.readFileSync(deps.file, 'utf8')) } catch { /* nothing saved yet */ }
  const valid = (c) => c && c.rates && typeof c.rates === 'object' && Number.isFinite(c.at)

  async function download() {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 6000)
    try {
      const res = await fetchFn(URL, { signal: ctl.signal })
      if (!res.ok) throw new Error('rates answered ' + res.status)
      const body = await res.json()
      const rates = { USD: 1 }
      for (const [k, v] of Object.entries(body.rates || {})) if (/^[A-Z]{3}$/.test(k) && Number.isFinite(v) && v > 0) rates[k] = v
      if (Object.keys(rates).length < 5) throw new Error('rates answer looked wrong')
      cache = { rates, date: String(body.date || ''), at: now() }
      try { if (deps.file) fs.writeFileSync(deps.file, JSON.stringify(cache)) } catch { /* it still works from memory */ }
    } finally { clearTimeout(t) }
  }

  // { rates, date, stale } or null when there is nothing at all (offline and never fetched).
  async function get() {
    if (valid(cache) && now() - cache.at < ttl) return { rates: cache.rates, date: cache.date, stale: false }
    inflight ??= download().catch(() => {}).finally(() => { inflight = null })
    await inflight
    return valid(cache) ? { rates: cache.rates, date: cache.date, stale: now() - cache.at >= ttl } : null
  }
  return { get }
}

module.exports = { createRates }
