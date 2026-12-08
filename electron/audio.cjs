// The audio helper's other half: one PowerShell process (audio-host.ps1) answers one JSON line per command.
// It stays up while PrismTB runs (the microphone button needs its state), and is restarted if it dies.
// Kept free of Electron so tests can run it against the helper's -Fake mode, which never touches Windows audio.
const { spawn } = require('child_process')

// opts: { script, args (extra powershell args, e.g. ['-Fake']), timeoutMs, idleMs (0 = never stop on its own), spawnFn }
function createAudio(opts) {
  const timeoutMs = opts.timeoutMs ?? 8000
  const idleMs = opts.idleMs ?? 0
  const spawnFn = opts.spawnFn || spawn
  let host = null, queue = [], idle = null

  const stop = () => {
    clearTimeout(idle)
    const h = host; host = null
    try { h && h.stdin.end() } catch { /* already closed */ }
    try { h && h.kill() } catch { /* already gone */ }
  }
  const start = () => {
    // opts.exe is the small compiled helper (about a fifth of the memory); opts.script is the PowerShell version, kept as a fallback
    const child = opts.exe
      ? spawnFn(opts.exe, opts.args || [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
      : spawnFn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', opts.script, ...(opts.args || [])], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
    let buf = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (d) => {
      buf += d
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
        const k = queue.findIndex((q) => q.host === child), next = k >= 0 ? queue.splice(k, 1)[0] : null
        if (next) { clearTimeout(next.t); try { next.resolve(JSON.parse(line)) } catch { next.resolve(null) } }
      }
    })
    // only the commands that were sent to THIS helper end here: a new helper may already have its own
    const gone = () => { if (host === child) host = null; const mine = queue.filter((q) => q.host === child); queue = queue.filter((q) => q.host !== child); mine.forEach((q) => { clearTimeout(q.t); q.resolve(null) }) }
    child.on('exit', gone); child.on('error', gone)
    child.stdin.on('error', () => {})
    return child
  }
  // Names and numbers go into one line of text: no line breaks, no stray spacing.
  const clean = (s) => String(s).replace(/[\r\n\0]+/g, ' ').replace(/\s+/g, ' ').trim()
  const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)))

  const run = (args) => new Promise((resolve) => {
    host ??= start()
    const item = { resolve, host, t: setTimeout(() => { queue = queue.filter((q) => q !== item); resolve(null); stop() }, timeoutMs) }
    queue.push(item)
    try { host.stdin.write(args.join(' ') + '\n') } catch { queue = queue.filter((q) => q !== item); clearTimeout(item.t); resolve(null) }
    clearTimeout(idle)
    if (idleMs) idle = setTimeout(stop, idleMs)
  })

  return {
    stop,
    get: () => run(['get']),
    setVolume: (v) => run(['set', String(pct(v))]),
    setMute: (m) => run(['mute', m ? '1' : '0']),
    setMicMute: (m) => run(['micmute', m ? '1' : '0']),
    apps: () => run(['apps']),
    setAppVolume: (name, v) => clean(name) ? run(['appvol', String(pct(v)), clean(name)]) : Promise.resolve(null),
    setAppMute: (name, m) => clean(name) ? run(['appmute', m ? '1' : '0', clean(name)]) : Promise.resolve(null),
    isRunning: () => !!host,
  }
}

module.exports = { createAudio }
