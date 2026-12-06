// What the Gaming and Work scenes need from the system: GPU load, ping, and a short clipboard history.
// The parsers and the history are pure so tests can feed them made-up output; the readers run real commands.
const { execFile } = require('child_process')

// nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits  ->  "37\n" (one line per card: the busiest wins)
function parseNvidia(text) {
  const n = String(text || '').split(/\r?\n/).map((l) => parseFloat(l)).filter(Number.isFinite)
  return n.length ? Math.max(0, Math.min(100, Math.round(Math.max(...n)))) : null
}
// typeperf "\GPU Engine(*engtype_3D)\Utilization Percentage" -sc 1 -> a CSV header then one row; the 3D engines add up
function parseTypeperf(text) {
  const rows = String(text || '').split(/\r?\n/).filter((l) => /^"/.test(l))
  if (rows.length < 2) return null
  const vals = rows[1].split('","').slice(1).map((v) => parseFloat(v.replace(/"/g, ''))).filter(Number.isFinite)
  if (!vals.length) return null
  return Math.max(0, Math.min(100, Math.round(vals.reduce((a, b) => a + b, 0))))
}
// "Reply from 1.1.1.1: bytes=32 time=14ms TTL=58" (also "time<1ms", and other languages' word for time)
function parsePing(text) {
  const m = /[=<]\s*(\d+)\s*ms/i.exec(String(text || ''))
  return m ? Math.max(1, Number(m[1])) : null
}

const run = (cmd, args, timeout) => new Promise((resolve) => execFile(cmd, args, { windowsHide: true, timeout }, (err, out) => resolve(err ? null : String(out))))
let gpuMode = null // 'nvidia' | 'counter' | 'none' once known
async function readGpu() {
  if (gpuMode !== 'counter' && gpuMode !== 'none') {
    const v = parseNvidia(await run('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits'], 4000))
    if (v != null) { gpuMode = 'nvidia'; return v }
  }
  if (gpuMode !== 'none') {
    const v = parseTypeperf(await run('typeperf', ['\\GPU Engine(*engtype_3D)\\Utilization Percentage', '-sc', '1'], 8000))
    if (v != null) { gpuMode = 'counter'; return v }
  }
  gpuMode = gpuMode === 'nvidia' ? 'nvidia' : 'none'
  return null
}
async function readPing(host = '1.1.1.1') { return parsePing(await run('ping', ['-n', '1', '-w', '1500', host], 4000)) }

// Clipboard history: newest first, no repeats, text only, trimmed. Lives in memory only.
// Copied text can be a password. Never keep what looks like one, never keep what the copying program marked as
// sensitive (password managers do), and forget everything after a few minutes.
const looksSecret = (t) => !/\s/.test(t) && t.length >= 16 && /[a-z]/.test(t) && /[A-Z0-9]/.test(t) && /[0-9]/.test(t) && !/^(https?:|[a-z]:[\\/]|\/)/i.test(t)
function createClipboardHistory({ max = 8, maxLen = 300, ttlMs = 5 * 60 * 1000, now = Date.now } = {}) {
  let items = []
  const fresh = () => { const t = now(); items = items.filter((x) => t - x.at < ttlMs); return items }
  return {
    add(text, sensitive = false) {
      const t = typeof text === 'string' ? text.trim() : ''
      if (!t || sensitive || looksSecret(t)) return false
      const v = t.length > maxLen ? t.slice(0, maxLen) : t
      fresh()
      if (items[0] && items[0].v === v) return false
      items = [{ v, at: now() }, ...items.filter((x) => x.v !== v)].slice(0, max)
      return true
    },
    list: () => fresh().map((x) => x.v),
    clear() { items = [] },
  }
}

module.exports = { parseNvidia, parseTypeperf, parsePing, readGpu, readPing, createClipboardHistory, looksSecret }
