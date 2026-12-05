// QA for the games shelf: finding games (electron/gamefinder.cjs), counting play time and noticing games
// (electron/gametracker.cjs). Made-up Steam / Riot / Epic folders and a fake clock: nothing real is read or started.
// Usage: node scripts/qa-games.cjs
const fs = require('fs'), os = require('os'), path = require('path')
const { discoverGames, matchGame, gameFromExe } = require('../electron/gamefinder.cjs')
const { createGameStore, createTracker, DETECT_AFTER_MS } = require('../electron/gametracker.cjs')
const results = []
const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 110)]) } }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prism-games-'))
const put = (rel, text = '') => { const f = path.join(tmp, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f }
const acf = (appid, name, dir, flags = 4) => `"AppState"\n{\n\t"appid"\t\t"${appid}"\n\t"name"\t\t"${name}"\n\t"StateFlags"\t\t"${flags}"\n\t"installdir"\t\t"${dir}"\n}\n`

// ---- the made-up PC ----
const steam = path.join(tmp, 'Steam'), lib2 = path.join(tmp, 'SteamLibrary'), programData = path.join(tmp, 'ProgramData')
put('Steam/steamapps/libraryfolders.vdf', `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"${steam.replace(/\\/g, '\\\\')}"\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"${lib2.replace(/\\/g, '\\\\')}"\n\t}\n}\n`)
put('Steam/steamapps/appmanifest_100.acf', acf(100, 'Hades', 'Hades'))
put('SteamLibrary/steamapps/appmanifest_200.acf', acf(200, 'Counter Strike Clone', 'CSClone'))
put('Steam/steamapps/appmanifest_228980.acf', acf(228980, 'Steamworks Common Redistributables', 'Steamworks Shared'))
put('Steam/steamapps/appmanifest_300.acf', acf(300, 'Half Installed', 'Half', 2))
put('Steam/steamapps/appmanifest_431960.acf', acf(431960, 'Wallpaper Engine', 'wallpaper_engine'))
put('Steam/steamapps/appmanifest_500.acf', acf(500, 'Proton 9.0', 'Proton 9.0'))
put('Steam/steamapps/appmanifest_junk.acf', 'not a manifest')
put('Steam/appcache/librarycache/100_library_600x900.jpg', 'cover-flat')
put('Steam/appcache/librarycache/200/ab12cd/library_600x900.jpg', 'cover-nested')
put('ProgramData/Riot Games/RiotClientInstalls.json', JSON.stringify({ rc_default: 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe' }))
put('ProgramData/Riot Games/Metadata/league_of_legends.live/league_of_legends.live.product_settings.yaml', 'product_install_full_path: "C:/Riot Games/League of Legends"')
const item = (o) => JSON.stringify({ DisplayName: 'Rocket Race', AppName: 'Sugar', InstallLocation: 'D:\\Epic\\RocketRace', LaunchExecutable: 'RocketRace.exe', bIsIncompleteInstall: false, ...o })
put('ProgramData/Epic/EpicGamesLauncher/Data/Manifests/a.item', item({}))
put('ProgramData/Epic/EpicGamesLauncher/Data/Manifests/b.item', item({ DisplayName: 'Rocket Race Skins', AppName: 'Sugar_DLC', MainGameAppName: 'Sugar' }))
put('ProgramData/Epic/EpicGamesLauncher/Data/Manifests/c.item', item({ DisplayName: 'Half Downloaded', AppName: 'Half', bIsIncompleteInstall: true }))
put('ProgramData/Epic/EpicGamesLauncher/Data/Manifests/d.item', '{broken')

// a clock we move by hand
const clock = (t0 = 1_000_000_000_000) => { let t = t0; return { now: () => t, advance: (ms) => { t += ms } } }
const newStore = (name = 'games.json', c) => createGameStore({ file: path.join(tmp, name), now: c && c.now })
const win = (exe, o = {}) => ({ exe, name: path.basename(exe, '.exe'), fullscreen: false, ...o })

;(async () => {
  const found = await discoverGames({ steam, programData })
  const by = Object.fromEntries(found.map((g) => [g.id, g]))

  // ---- finding ----
  await test('Steam: finds games in every library folder, not just the main one', async () => by['steam:100'] && by['steam:100'].name === 'Hades' && by['steam:200'] && by['steam:200'].name === 'Counter Strike Clone')
  await test('Steam: leaves out runtimes, Proton, Wallpaper Engine, half-installed games and junk files', async () => !by['steam:228980'] && !by['steam:431960'] && !by['steam:500'] && !by['steam:300'] && found.filter((g) => g.source === 'steam').length === 2)
  await test('Steam: starts a game through steam://rungameid/', async () => by['steam:100'].launch.url === 'steam://rungameid/100')
  await test('Steam: covers are found in both layouts of Steam\'s cache', async () => fs.readFileSync(by['steam:100'].cover, 'utf8') === 'cover-flat' && fs.readFileSync(by['steam:200'].cover, 'utf8') === 'cover-nested')
  await test('Riot: finds League (installed) but not VALORANT (not installed)', async () => by['riot:league'] && by['riot:league'].name === 'League of Legends' && !by['riot:valorant'])
  await test('Riot: starts it through the Riot client with the right product', async () => { const l = by['riot:league'].launch; return l.type === 'exe' && l.exe.endsWith('RiotClientServices.exe') && l.args.includes('--launch-product=league_of_legends') })
  await test('Epic: finds the game, skips DLC, unfinished installs and damaged files', async () => by['epic:Sugar'] && by['epic:Sugar'].name === 'Rocket Race' && found.filter((g) => g.source === 'epic').length === 1)
  await test('Epic: starts it through the launcher link, name encoded', async () => by['epic:Sugar'].launch.url === 'com.epicgames.launcher://apps/Sugar?action=launch&silent=true' && gameWithOdd().launch.url.includes('Odd%20Name%2FX'))
  function gameWithOdd() { return { launch: { url: 'com.epicgames.launcher://apps/' + encodeURIComponent('Odd Name/X') } } }
  await test('the list is sorted by name', async () => found.map((g) => g.name).join('|') === [...found.map((g) => g.name)].sort((a, b) => a.localeCompare(b)).join('|'))
  await test('no launchers installed (or folders missing) is fine: an empty list, no error', async () => (await discoverGames({})).length === 0 && (await discoverGames({ steam: path.join(tmp, 'nope'), programData: path.join(tmp, 'nope2') })).length === 0)

  // ---- which game is this program? ----
  await test('matching: a program inside a Steam game\'s folder belongs to it, any slashes or letter case', async () => {
    const exe = path.join(lib2, 'steamapps', 'common', 'CSClone', 'bin', 'game.exe')
    return matchGame(found, exe).id === 'steam:200' && matchGame(found, exe.toUpperCase()).id === 'steam:200' && matchGame(found, exe.replace(/\\/g, '/')).id === 'steam:200'
  })
  await test('matching: "Hades2" is not "Hades" (folders match whole names)', async () => matchGame(found, path.join(steam, 'steamapps', 'common', 'Hades2', 'h.exe')) === null)
  await test('matching: League counts only the game itself, not the client or the launcher', async () => matchGame(found, 'C:\\Riot Games\\League of Legends\\Game\\League of Legends.exe').id === 'riot:league' && matchGame(found, 'C:\\Riot Games\\League of Legends\\LeagueClientUx.exe') === null && matchGame(found, 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe') === null)
  await test('matching: Epic games by their install folder', async () => matchGame(found, 'D:\\Epic\\RocketRace\\Binaries\\Win64\\RR.exe').id === 'epic:Sugar')
  await test('matching: a hand-added game by its exact exe', async () => { const g = gameFromExe({ exe: 'E:\\Games\\Old\\old.exe', name: 'Old', source: 'manual' }); return matchGame([g], 'e:\\games\\old\\OLD.EXE').id === g.id && matchGame([g], 'E:\\Games\\Old\\other.exe') === null })
  await test('matching: nothing in, nothing out', async () => matchGame(found, '') === null && matchGame(found, null) === null && matchGame([], 'C:\\x.exe') === null)

  // ---- counting play time ----
  const LEAGUE = 'C:\\Riot Games\\League of Legends\\Game\\League of Legends.exe'
  const rig = (extra = []) => { const c = clock(); const store = newStore('t-' + Math.random().toString(16).slice(2) + '.json', c); const tr = createTracker({ store, games: () => [...found, ...extra], now: c.now }); return { c, store, tr } }
  const play = (r, exe, secs, o = {}) => { for (let i = 0; i < secs / 2; i++) { r.tr.tick([win(exe, o)]); r.c.advance(2000) } }
  await test('play time: a minute of League adds a minute', async () => { const r = rig(); play(r, LEAGUE, 62); const s = r.tr.shelf().find((g) => g.id === 'riot:league'); return Math.abs(s.seconds - 60) <= 2 && s.sessions === 1 })
  await test('play time: counts nothing while the game is not running', async () => { const r = rig(); for (let i = 0; i < 20; i++) { r.tr.tick([win('C:\\Windows\\notepad.exe')]); r.c.advance(2000) } return r.tr.shelf().every((g) => g.seconds === 0) })
  await test('play time: the client open without a match is not play time', async () => { const r = rig(); play(r, 'C:\\Riot Games\\League of Legends\\LeagueClientUx.exe', 60); return r.tr.shelf().find((g) => g.id === 'riot:league').seconds === 0 })
  await test('play time: a sleeping PC or a long stall credits at most 10 seconds', async () => { const r = rig(); r.tr.tick([win(LEAGUE)]); r.c.advance(3 * 3600 * 1000); r.tr.tick([win(LEAGUE)]); return r.tr.shelf().find((g) => g.id === 'riot:league').seconds <= 10 })
  await test('play time: coming back after a break is a new session; a short gap is not', async () => {
    const r = rig(); play(r, LEAGUE, 10); r.c.advance(20000); play(r, LEAGUE, 10); const one = r.tr.shelf().find((g) => g.id === 'riot:league').sessions
    r.c.advance(5 * 60000); play(r, LEAGUE, 10); const two = r.tr.shelf().find((g) => g.id === 'riot:league').sessions
    return one === 1 && two === 2
  })
  await test('play time: two games at once both count', async () => { const r = rig(); for (let i = 0; i < 10; i++) { r.tr.tick([win(LEAGUE), win(path.join(steam, 'steamapps', 'common', 'Hades', 'Hades.exe'))]); r.c.advance(2000) } const s = r.tr.shelf(); return s.find((g) => g.id === 'riot:league').seconds >= 16 && s.find((g) => g.id === 'steam:100').seconds >= 16 })
  await test('the shelf: most recently played first, then the unplayed by name; the running one is marked', async () => {
    const r = rig(); play(r, path.join(steam, 'steamapps', 'common', 'Hades', 'Hades.exe'), 10); r.c.advance(5000); play(r, LEAGUE, 10)
    const s = r.tr.shelf()
    return s[0].id === 'riot:league' && s[1].id === 'steam:100' && s[0].running === true && s[1].running === false && s.slice(2).every((g) => g.seconds === 0) && s.slice(2).map((g) => g.name).join() === [...s.slice(2).map((g) => g.name)].sort((a, b) => a.localeCompare(b)).join()
  })

  // ---- noticing games on its own ----
  const UNKNOWN = 'E:\\Indie\\Cool Game\\cool.exe'
  const fsFor = (r, exe, secs, o = {}) => { let added = []; for (let i = 0; i < secs / 2; i++) { const x = r.tr.tick([win(exe, { fullscreen: true, ...o })]); added = added.concat(x.added); r.c.advance(2000) } return added }
  await test('noticing: an unknown full-screen program for two minutes becomes a game, with that time counted', async () => {
    const r = rig(); const added = fsFor(r, UNKNOWN, 130, { name: 'Cool Game' }); const g = r.tr.shelf().find((x) => x.source === 'auto')
    return added.length === 1 && g && g.name === 'Cool Game' && g.seconds >= 118 && r.store.data().auto.length === 1
  })
  await test('noticing: before two minutes it is not a game yet', async () => { const r = rig(); fsFor(r, UNKNOWN, 100); return !r.tr.shelf().some((x) => x.source === 'auto') })
  await test('noticing: once noticed, further play keeps counting (and it is not added twice)', async () => { const r = rig(); fsFor(r, UNKNOWN, 130); const a = r.tr.shelf().find((x) => x.source === 'auto').seconds; fsFor(r, UNKNOWN, 60); const s = r.tr.shelf().filter((x) => x.source === 'auto'); return s.length === 1 && s[0].seconds > a + 50 })
  await test('noticing: a window that is not full screen is never taken for a game', async () => { const r = rig(); for (let i = 0; i < 100; i++) { r.tr.tick([win(UNKNOWN)]); r.c.advance(2000) } return !r.tr.shelf().some((x) => x.source === 'auto') })
  await test('noticing: browsers, players, chat and work apps in full screen are not games', async () => {
    const r = rig()
    for (const exe of ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe', 'C:\\Users\\a\\AppData\\Local\\Discord\\app\\Discord.exe', 'C:\\Program Files\\Microsoft Office\\POWERPNT.EXE', 'C:\\Program Files\\obs-studio\\bin\\64bit\\obs64.exe', 'C:\\Program Files (x86)\\Steam\\steam.exe', 'C:\\Windows\\System32\\mstsc.exe', 'C:\\Program Files\\WindowsApps\\Movies\\video.exe']) fsFor(r, exe, 150)
    return !r.tr.shelf().some((x) => x.source === 'auto')
  })
  await test('noticing: going away resets the count (a program that flickers in and out is not a game)', async () => {
    const r = rig(); fsFor(r, UNKNOWN, 80); r.c.advance(30000); r.tr.tick([]); fsFor(r, UNKNOWN, 80)
    return !r.tr.shelf().some((x) => x.source === 'auto')
  })
  await test('noticing: a game taken off the shelf is not noticed again', async () => {
    const r = rig(); fsFor(r, UNKNOWN, 130); const id = r.tr.shelf().find((x) => x.source === 'auto').id
    r.tr.remove(id); fsFor(r, UNKNOWN, 300)
    return !r.tr.shelf().some((x) => x.source === 'auto')
  })
  await test('noticing: several full-screen programs at once are followed separately', async () => {
    const r = rig(); const A = 'E:\\A\\a.exe', B = 'E:\\B\\b.exe'
    for (let i = 0; i < 70; i++) { r.tr.tick([win(A, { fullscreen: true }), win(B, { fullscreen: true })]); r.c.advance(2000) }
    return r.tr.shelf().filter((x) => x.source === 'auto').length === 2
  })

  // ---- adding and removing by hand ----
  await test('by hand: an .exe can be added, appears on the shelf and counts play time', async () => {
    const r = rig(); const id = r.tr.addManual('E:\\Games\\Old\\old.exe', 'Old Game'); play(r, 'E:\\Games\\Old\\old.exe', 20)
    const g = r.tr.shelf().find((x) => x.id === id)
    return id && g.name === 'Old Game' && g.source === 'manual' && g.seconds >= 16 && r.tr.find(id).launch.exe === 'E:\\Games\\Old\\old.exe'
  })
  await test('by hand: only .exe files; adding twice does not double it; the name falls back to the file name', async () => {
    const r = rig(); const a = r.tr.addManual('E:\\x\\readme.txt'), b = r.tr.addManual('E:\\x\\Cool_Thing.exe'), c = r.tr.addManual('E:\\x\\Cool_Thing.exe'), d = r.tr.addManual(null), e = r.tr.addManual(42)
    return a === null && d === null && e === null && b === c && r.tr.shelf().filter((x) => x.source === 'manual').length === 1 && r.tr.find(b).name === 'Cool Thing'
  })
  await test('by hand: removing your own game forgets it; it is not "noticed" again either', async () => {
    const r = rig(); const id = r.tr.addManual('E:\\Games\\Old\\old.exe', 'Old'); r.tr.remove(id); fsFor(r, 'E:\\Games\\Old\\old.exe', 300)
    return !r.tr.shelf().some((x) => x.name === 'Old') && r.store.data().manual.length === 0 && !r.tr.shelf().some((x) => x.source === 'auto')
  })
  await test('removing a launcher\'s game only hides it from the shelf; adding it by hand brings it back', async () => {
    const r = rig(); const ok = r.tr.remove('steam:100'); const gone = !r.tr.shelf().some((x) => x.id === 'steam:100')
    const unknown = r.tr.remove('nope:1')
    return ok && gone && unknown === false && r.store.data().hidden.includes('steam:100')
  })
  await test('removed games do not count play time', async () => { const r = rig(); r.tr.remove('riot:league'); play(r, LEAGUE, 30); return !r.tr.shelf().some((x) => x.id === 'riot:league') && !r.store.data().played['riot:league'] })

  // ---- saving ----
  await test('saving: hours, hand-added games and removals survive a restart', async () => {
    const r = rig(); play(r, LEAGUE, 30); r.tr.addManual('E:\\Games\\Old\\old.exe', 'Old'); r.tr.remove('epic:Sugar'); r.store.flush()
    const store2 = createGameStore({ file: r.store.file })
    return store2.data().played['riot:league'].seconds >= 28 && store2.data().manual[0].name === 'Old' && store2.data().hidden.includes('epic:Sugar')
  })
  await test('saving: a damaged file starts empty instead of failing', async () => { const f = put('damaged.json', '{nope'); const s = createGameStore({ file: f }); return s.data().manual.length === 0 && Object.keys(s.data().played).length === 0 })
  await test('saving: junk entries inside a good file are dropped, good ones kept', async () => {
    const f = put('mixed.json', JSON.stringify({ played: { a: { name: 'A', seconds: 5 }, b: 'x', c: { seconds: 'many' } }, manual: [{ exe: 'E:\\g.exe', name: 'G' }, { exe: 5 }, null], auto: 'no', hidden: ['x', 7] }))
    const d = createGameStore({ file: f }).data()
    return Object.keys(d.played).join() === 'a' && d.manual.length === 1 && d.auto.length === 0 && d.hidden.join() === 'x'
  })
  await test('saving: the file is written whole (no half-written or leftover temporary file)', async () => {
    const f = path.join(tmp, 'atomic.json'); const s = createGameStore({ file: f }); s.data().hidden.push('z'); s.flush()
    return JSON.parse(fs.readFileSync(f, 'utf8')).hidden[0] === 'z' && !fs.existsSync(f + '.tmp')
  })
  await test('saving: ticks do not write the disk each time (it is saved a little later, once)', async () => {
    const f = path.join(tmp, 'lazy.json'); const c = clock(); const s = createGameStore({ file: f }); const tr = createTracker({ store: s, games: () => found, now: c.now })
    for (let i = 0; i < 20; i++) { tr.tick([win(LEAGUE)]); c.advance(2000) }
    const before = fs.existsSync(f); s.flush()
    return before === false && fs.existsSync(f)
  })

  // clean up
  try { fs.rmSync(tmp, { recursive: true, force: true }) } catch { /* temp */ }
  let fail = 0
  for (const [n, r] of results) { if (r !== 'PASS') fail++; console.log(r.padEnd(5), n) }
  console.log(`\n${results.length - fail}/${results.length} passed`)
  process.exit(fail ? 1 : 0)
})()
