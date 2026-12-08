// QA for the audio helper (electron/audio-host.ps1 + electron/audio.cjs) in its -Fake mode: it keeps everything in memory,
// so no real speaker, microphone or app volume is touched.
// Usage: node scripts/qa-audio.cjs          (fake only)
//        node scripts/qa-audio.cjs --real   (also READS the real devices to prove the Windows code compiles; changes nothing)
const path = require('path')
const { createAudio } = require('../electron/audio.cjs')
const { comboToAccelerator: acc } = require('../electron/hotkey.cjs')

const SCRIPT = path.join(__dirname, '..', 'electron', 'audio-host.ps1')
const EXE = path.join(__dirname, '..', 'electron', 'helpers', 'bin', 'audio-host.exe')
const USE_EXE = require('fs').existsSync(EXE) && !process.argv.includes('--ps1')
const results = []
const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 90)]) } }
const fake = (o = {}) => createAudio({ ...(USE_EXE ? { exe: EXE } : { script: SCRIPT }), args: ['-Fake'], ...o })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const a = fake()

  await test('get answers volume, mute and the microphone', async () => {
    const s = await a.get()
    return s.volume === 40 && s.muted === false && s.micPresent === true && s.micMuted === false
  })
  await test('set changes the volume and clamps to 0-100', async () => {
    const hi = await a.setVolume(250), lo = await a.setVolume(-5), mid = await a.setVolume(58)
    return hi.volume === 100 && lo.volume === 0 && mid.volume === 58
  })
  await test('mute and unmute the speakers', async () => (await a.setMute(true)).muted === true && (await a.setMute(false)).muted === false)
  await test('micmute mutes only the microphone, and unmutes it', async () => {
    const on = await a.setMicMute(true)
    const off = await a.setMicMute(false)
    return on.micMuted === true && on.muted === false && off.micMuted === false
  })
  await test('apps lists the programs, sound-making ones first', async () => {
    const r = await a.apps()
    const names = r.apps.map((x) => x.name)
    return names.join() === 'Discord,Spotify,chrome,Riot Client' && r.apps[0].path.endsWith('Discord.exe') && r.apps[0].volume === 100
  })
  await test('appvol sets one program, leaves the others alone', async () => {
    const r = await a.setAppVolume('Spotify', 25)
    const by = Object.fromEntries(r.apps.map((x) => [x.name, x.volume]))
    return by.Spotify === 25 && by.Discord === 100 && by.chrome === 30
  })
  await test('program names with spaces work', async () => {
    const r = await a.setAppVolume('Riot Client', 90)
    return r.apps.find((x) => x.name === 'Riot Client').volume === 90
  })
  await test('appmute mutes and unmutes one program', async () => {
    const on = await a.setAppMute('Discord', true)
    const off = await a.setAppMute('Riot Client', false)
    return on.apps.find((x) => x.name === 'Discord').muted === true && off.apps.find((x) => x.name === 'Riot Client').muted === false
  })
  await test('an unknown program changes nothing and does not break the helper', async () => {
    const r = await a.setAppVolume('NoSuchApp', 10)
    return r && r.apps.length === 4 && (await a.get()).volume === 58
  })
  await test('an empty or line-break name is refused before it reaches the helper', async () => (await a.setAppVolume('', 10)) === null && (await a.setAppMute('  \n ', true)) === null)
  await test('a name cannot smuggle a second command (line breaks become spaces)', async () => {
    const before = (await a.get()).volume
    await a.setAppVolume('x\nset 1', 10)
    return (await a.get()).volume === before
  })
  await test('many commands at once are answered in order', async () => {
    const rs = await Promise.all([a.setVolume(10), a.setVolume(20), a.setVolume(30), a.get()])
    return rs.map((x) => x.volume).join() === '10,20,30,30'
  })
  await test('a helper that dies is started again for the next command', async () => {
    await a.get(); a.stop()
    return !a.isRunning() && (await a.get()).volume === 40 && a.isRunning() // a fresh fake helper starts from its own state
  })
  await test('the helper stops by itself after idleMs, and comes back on demand', async () => {
    const b = fake({ idleMs: 300 })
    await b.get(); const up = b.isRunning()
    await wait(700)
    const down = !b.isRunning()
    const again = (await b.get()).volume === 40
    b.stop()
    return up && down && again
  })
  await test('a command that gets no answer times out instead of hanging', async () => {
    const b = createAudio({ script: path.join(__dirname, '..', 'package.json'), args: [], timeoutMs: 600, spawnFn: () => { // a helper that never answers
      const { spawn } = require('child_process'); return spawn(process.execPath, ['-e', 'setTimeout(() => {}, 5000)'], { stdio: ['pipe', 'pipe', 'ignore'] }) } })
    const t = Date.now(); const r = await b.get(); b.stop()
    return r === null && Date.now() - t < 2500
  })
  a.stop()

  await test('a saved key combo becomes an Electron shortcut', async () => acc({ ctrl: true, alt: true, shift: false, code: 'KeyM' }) === 'Control+Alt+M' && acc({ ctrl: true, shift: true, code: 'Digit5' }) === 'Control+Shift+5' && acc({ alt: true, code: 'F9' }) === 'Alt+F9' && acc({ ctrl: true, code: 'Numpad2' }) === 'Control+num2' && acc({ ctrl: true, code: 'Backquote' }) === 'Control+`')
  await test('a bare letter or Shift+letter is refused (it would steal that key from every program), a bare F-key is fine', async () => acc({ code: 'KeyM' }) === null && acc({ shift: true, code: 'KeyM' }) === null && acc({ code: 'F8' }) === 'F8')
  await test('junk or empty combos give no shortcut', async () => acc(null) === null && acc({}) === null && acc({ ctrl: true, code: 'Escape' }) === null && acc('Ctrl+M') === null)

  if (process.argv.includes('--real')) {
    await test('REAL (read only): the Windows audio code compiles and reports the devices', async () => {
      const r = createAudio({ script: SCRIPT, timeoutMs: 30000 })
      const s = await r.get(), p = await r.apps()
      r.stop()
      console.log('   real state:', JSON.stringify(s), '| programs:', p && p.apps.map((x) => x.name + ' ' + x.volume + (x.muted ? ' (muted)' : '')).join(', '))
      return s && typeof s.volume === 'number' && typeof s.micPresent === 'boolean' && p && Array.isArray(p.apps)
    })
  }

  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed`)
  process.exit(fail ? 1 : 0)
})()
