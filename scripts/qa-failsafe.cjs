// QA for the failsafe helper (electron/failsafe.ps1), in dry-run mode: it logs what it would do and never touches the taskbar.
// Usage: node scripts/qa-failsafe.cjs
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn, execFileSync } = require('child_process')

const SCRIPT = path.join(__dirname, '..', 'electron', 'failsafe.ps1')
const EXE = path.join(__dirname, '..', 'electron', 'helpers', 'bin', 'failsafe.exe')
const USE_EXE = fs.existsSync(EXE) && !process.argv.includes('--ps1')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-failsafe-'))
const results = []
const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const read = (f) => { try { return fs.readFileSync(f, 'utf8') } catch { return '' } }

// A stand-in for PrismTB: a process that just waits.
const fakeParent = () => spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120000)'], { stdio: 'ignore' })
function helper(parentPid, name, extra = []) {
  const log = path.join(dir, name + '.log'), hb = path.join(dir, name + '.hb')
  const settings = path.join(dir, name + '.json')
  fs.writeFileSync(settings, JSON.stringify({ taskbarRestoreTo: false }))
  const p = spawn(USE_EXE ? EXE : 'powershell.exe', [...(USE_EXE ? [] : ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT]), '-ParentPid', String(parentPid),
    '-Heartbeat', hb, '-Settings', settings, '-Log', log, '-StaleSec', '2', '-DryRun', ...extra], { stdio: 'ignore', windowsHide: true })
  let exited = false
  p.on('exit', () => { exited = true })
  return { p, log, hb, beat: () => fs.writeFileSync(hb, String(Date.now())), exited: () => exited }
}
async function until(fn, ms) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return Date.now() - t; await wait(100) } return null }

;(async () => {
  await test('the helper\'s Windows code compiles (checked without calling it)', async () => {
    const src = fs.readFileSync(SCRIPT, 'utf8')
    const code = src.slice(src.indexOf("@'") + 2, src.indexOf("'@"))
    const f = path.join(dir, 'compile.ps1')
    fs.writeFileSync(f, "Add-Type -TypeDefinition @'" + code + "'@\n[PrismFailsafe].GetMethod('Show') -ne $null")
    return execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8', windowsHide: true }).trim() === 'True'
  })

  await test('PrismTB not running at all: shows the taskbar at once and exits', async () => {
    const h = helper(999999, 'none')
    const t = await until(h.exited, 15000)
    return t !== null && read(h.log).includes('showing the Windows taskbar: PrismTB is not running')
  })

  const parent = fakeParent()
  const h = helper(parent.pid, 'main')
  h.beat()
  const keep = setInterval(h.beat, 500)
  await until(() => read(h.log).includes('watching'), 15000)

  await test('while the heartbeat is fresh it does nothing', async () => {
    await wait(3500)
    return !read(h.log).includes('showing')
  })

  await test('a stale heartbeat (frozen or not drawing) shows the taskbar within a few seconds', async () => {
    clearInterval(keep)
    const t = await until(() => read(h.log).includes('no heartbeat'), 8000)
    return t !== null && t < 4500
  })

  await test('it logs when the heartbeat comes back', async () => {
    const k = setInterval(h.beat, 500); h.beat()
    const t = await until(() => read(h.log).includes('heartbeat is back'), 5000)
    clearInterval(k)
    return t !== null
  })

  await test('PrismTB killed: shows the taskbar within about a second, and the helper exits', async () => {
    parent.kill()
    const t = await until(() => read(h.log).includes('PrismTB closed'), 6000)
    const gone = await until(h.exited, 5000)
    return t !== null && t < 2000 && gone !== null
  })

  await test('launched the way the app launches it, it outlives a killed PrismTB and brings the taskbar back', async () => {
    // a stand-in PrismTB that starts the helper with the app's own code, then gets killed
    const log = path.join(dir, 'real.log')
    const code = "const { startFailsafe } = require(" + JSON.stringify(path.join(__dirname, '..', 'electron', 'failsafe.cjs')) + ");" +
      "startFailsafe({ script: " + JSON.stringify(SCRIPT) + ", exe: " + JSON.stringify(USE_EXE ? EXE : null) + ", parentPid: process.pid, heartbeat: " + JSON.stringify(path.join(dir, 'real.hb')) + ", settings: " + JSON.stringify(path.join(dir, 'main.json')) + ", log: " + JSON.stringify(log) + ", staleSec: 2, dryRun: true });" +
      "setInterval(() => require('fs').writeFileSync(" + JSON.stringify(path.join(dir, 'real.hb')) + ", '1'), 500)"
    const app = spawn(process.execPath, ['-e', code], { stdio: 'ignore' })
    const watching = await until(() => read(log).includes('watching'), 15000)
    app.kill()
    const t = await until(() => read(log).includes('PrismTB closed'), 6000)
    return watching !== null && t !== null && !read(log).includes('no heartbeat')
  })

  await test('it reads the settings to know whether to undo auto-hide (no errors in the log)', async () => !/error|exception/i.test(read(h.log)))

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed`)
  if (!process.env.KEEP) try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* temp */ }
  else console.log(dir)
  process.exit(fail ? 1 : 0)
})()
