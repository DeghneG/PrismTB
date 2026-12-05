// Countdown timers started from the Start/Search box. They live here, in the main process, so a rebuilt bar (see
// selfheal.cjs) doesn't lose them. Free of Electron so tests can drive it with a fake clock.
const MAX_TIMERS = 10
const MIN_MS = 1000, MAX_MS = 24 * 3600 * 1000

// deps: { now, setTimer, clearTimer, onChange(list), onDone(timer) }
function createTimers(deps = {}) {
  const now = deps.now || (() => Date.now())
  const setTimer = deps.setTimer || setTimeout, clearTimer = deps.clearTimer || clearTimeout
  let nextId = 1
  const active = new Map() // id -> { id, label, ms, endsAt, handle }

  const list = () => [...active.values()].map(({ id, label, ms, endsAt }) => ({ id, label, ms, endsAt })).sort((a, b) => a.endsAt - b.endsAt)
  const changed = () => { try { deps.onChange && deps.onChange(list()) } catch { /* the UI will catch up */ } }

  function start(ms, label = '') {
    ms = Math.round(Number(ms))
    if (!Number.isFinite(ms) || ms < MIN_MS || ms > MAX_MS) return null
    if (active.size >= MAX_TIMERS) return null
    const id = nextId++
    const t = { id, label: String(label || '').replace(/[\r\n\0]+/g, ' ').trim().slice(0, 40), ms, endsAt: now() + ms, handle: null }
    t.handle = setTimer(() => {
      if (!active.delete(id)) return
      try { deps.onDone && deps.onDone({ id, label: t.label, ms }) } catch { /* a failed chime must not stop the rest */ }
      changed()
    }, ms)
    if (t.handle && t.handle.unref) t.handle.unref()
    active.set(id, t)
    changed()
    return id
  }

  function cancel(id) {
    const t = active.get(Number(id))
    if (!t) return false
    clearTimer(t.handle); active.delete(t.id)
    changed()
    return true
  }

  const stop = () => { for (const t of active.values()) clearTimer(t.handle); active.clear() }
  return { start, cancel, list, stop, MAX_TIMERS }
}

module.exports = { createTimers }
