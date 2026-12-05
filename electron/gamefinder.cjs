// Finds the games installed on this PC by reading what the launchers themselves keep on disk: Steam's library files,
// Riot's install records and Epic's manifests. Nothing is scanned blindly, and nothing is sent anywhere.
// Folder locations are passed in, so tests can point it at made-up folders.
const fs = require('fs')
const path = require('path')

const lc = (p) => String(p || '').replace(/\//g, '\\').toLowerCase()
const withSlash = (p) => { const n = lc(p); return n.endsWith('\\') ? n : n + '\\' }
const read = async (f) => { try { return await fs.promises.readFile(f, 'utf8') } catch { return null } }
const exists = async (f) => { try { await fs.promises.access(f); return true } catch { return false } }
const ls = async (d) => { try { return await fs.promises.readdir(d) } catch { return [] } }

// ---------- Steam ----------
// Tools, runtimes and servers that live in Steam's library but are not something you play.
const STEAM_NOT_GAMES = new Set(['228980', '431960', '365670', '250820', '1493710', '1628350', '1070560', '1391110', '1826330', '2180100'])
const STEAM_NOT_GAME_NAME = /(steamworks|redistributable|proton|steam linux runtime|wallpaper engine|dedicated server|\bsdk\b|\bblender\b)/i

// Valve's own text format: "key"  "value" lines. Backslashes in paths are doubled.
const vdfValue = (text, key) => { const m = new RegExp('"' + key + '"\\s+"([^"]*)"', 'i').exec(text); return m ? m[1].replace(/\\\\/g, '\\') : null }
const vdfValues = (text, key) => [...text.matchAll(new RegExp('"' + key + '"\\s+"([^"]*)"', 'gi'))].map((m) => m[1].replace(/\\\\/g, '\\'))

async function steamCover(steamRoot, appid) {
  const dir = path.join(steamRoot, 'appcache', 'librarycache')
  for (const f of [appid + '_library_600x900.jpg', appid + '_header.jpg']) if (await exists(path.join(dir, f))) return path.join(dir, f)
  // newer Steam keeps them as librarycache/<appid>/<hash>/library_600x900.jpg
  const sub = path.join(dir, String(appid))
  for (const name of ['library_600x900.jpg', 'header.jpg']) {
    if (await exists(path.join(sub, name))) return path.join(sub, name)
    for (const h of await ls(sub)) if (await exists(path.join(sub, h, name))) return path.join(sub, h, name)
  }
  return null
}

async function findSteam(steamRoot) {
  if (!steamRoot) return []
  const libs = new Set([steamRoot])
  const lf = await read(path.join(steamRoot, 'steamapps', 'libraryfolders.vdf'))
  if (lf) vdfValues(lf, 'path').forEach((p) => p && libs.add(p))
  const out = []
  for (const lib of libs) {
    const apps = path.join(lib, 'steamapps')
    for (const f of await ls(apps)) {
      if (!/^appmanifest_\d+\.acf$/i.test(f)) continue
      const acf = await read(path.join(apps, f))
      if (!acf) continue
      const appid = vdfValue(acf, 'appid'), name = vdfValue(acf, 'name'), dir = vdfValue(acf, 'installdir')
      const flags = Number(vdfValue(acf, 'StateFlags') ?? 4)
      if (!appid || !name || !dir || STEAM_NOT_GAMES.has(appid) || STEAM_NOT_GAME_NAME.test(name)) continue
      if (!(flags & 4)) continue // not fully installed
      out.push({
        id: 'steam:' + appid, name, source: 'steam',
        launch: { type: 'url', url: 'steam://rungameid/' + appid },
        match: { prefix: withSlash(path.join(apps, 'common', dir)) },
        cover: await steamCover(steamRoot, appid),
      })
    }
  }
  return out
}

// ---------- Riot ----------
const RIOT = [
  { key: 'league_of_legends.live', product: 'league_of_legends', name: 'League of Legends', id: 'riot:league', exes: ['league of legends.exe'] },
  { key: 'valorant.live', product: 'valorant', name: 'VALORANT', id: 'riot:valorant', exes: ['valorant-win64-shipping.exe'] },
  { key: 'bacon.live', product: 'bacon', name: 'Legends of Runeterra', id: 'riot:runeterra', exes: ['lor.exe'] },
]
async function findRiot(programData) {
  if (!programData) return []
  const root = path.join(programData, 'Riot Games')
  const inst = await read(path.join(root, 'RiotClientInstalls.json'))
  let client = null
  try { const j = JSON.parse(inst); client = j.rc_default || j.rc_live || null } catch { /* Riot is not installed */ }
  if (!client) return []
  const out = []
  for (const g of RIOT) {
    if (!(await exists(path.join(root, 'Metadata', g.key, g.key + '.product_settings.yaml')))) continue
    out.push({
      id: g.id, name: g.name, source: 'riot', exe: client,
      launch: { type: 'exe', exe: client, args: ['--launch-product=' + g.product, '--launch-patchline=live'] },
      // only the game itself counts as playing, not the Riot client or the launcher windows
      match: { exes: g.exes },
      cover: null,
    })
  }
  return out
}

// ---------- Epic ----------
async function findEpic(programData) {
  if (!programData) return []
  const dir = path.join(programData, 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests')
  const out = []
  for (const f of await ls(dir)) {
    if (!/\.item$/i.test(f)) continue
    let j; try { j = JSON.parse(await read(path.join(dir, f))) } catch { continue }
    if (!j || !j.AppName || !j.DisplayName || !j.InstallLocation || j.bIsIncompleteInstall) continue
    if (j.MainGameAppName && j.MainGameAppName !== j.AppName) continue // add-ons and DLC
    const exe = j.LaunchExecutable ? path.join(j.InstallLocation, j.LaunchExecutable) : null
    out.push({
      id: 'epic:' + j.AppName, name: j.DisplayName, source: 'epic', exe,
      launch: { type: 'url', url: 'com.epicgames.launcher://apps/' + encodeURIComponent(j.AppName) + '?action=launch&silent=true' },
      match: { prefix: withSlash(j.InstallLocation) },
      cover: null,
    })
  }
  return out
}

// roots: { steam, programData }. Returns every installed game the launchers know about, sorted by name.
async function discoverGames(roots = {}) {
  const lists = await Promise.all([findSteam(roots.steam), findRiot(roots.programData), findEpic(roots.programData)].map((p) => p.catch(() => [])))
  return lists.flat().sort((a, b) => a.name.localeCompare(b.name))
}

// ---------- games added by hand or noticed while playing ----------
const hash = (s) => { let h = 5381; for (const c of lc(s)) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36) }
function gameFromExe({ exe, name, source }) {
  return { id: source + ':' + hash(exe), name, source, exe, launch: { type: 'exe', exe, args: [] }, match: { exe: lc(exe) }, cover: null }
}
// "Hades_Win64-Shipping.exe" -> "Hades Win64 Shipping" when nothing better is known
const prettyName = (exe) => path.basename(String(exe), path.extname(String(exe))).replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim()

// Which known game does this running program belong to? (first match wins)
function matchGame(games, exe) {
  if (!exe) return null
  const full = lc(exe), base = path.win32.basename(full)
  for (const g of games) {
    const m = g.match || {}
    if (m.exe && m.exe === full) return g
    if (m.exes && m.exes.includes(base)) return g
    if (m.prefix && full.startsWith(m.prefix)) return g
  }
  return null
}

module.exports = { discoverGames, gameFromExe, prettyName, matchGame, hash, lc }
