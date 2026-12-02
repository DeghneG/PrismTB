// QA stub: a fake window.prism that records every call, so buttons can be tested without side effects.
const { contextBridge } = require('electron')
const calls = []
const ignoreCalls = []
const subs = {}
const rec = (name, ret) => (...a) => { calls.push([name, ...a]); return ret === undefined ? undefined : (typeof ret === 'function' ? ret(...a) : ret) }
const sub = (ch) => (cb) => { (subs[ch] ||= []).push(cb); return () => {} }
const apps = ['Calculator', 'Google Chrome', 'Notepad', 'Paint', 'Spotify', 'Visual Studio Code', 'Word', 'Excel'].map((n) => ({ name: n, path: 'C:/fake/' + n + '.lnk' }))
let settings = { theme: 'dark', accent: '#7cc4ff', city: '', reserveSpace: true, skin: 'none', bars: 'all', discordKeys: { mute: null, deafen: null }, hideTaskbar: false, startAtLogin: false, style: 'islands', opacity: 70, blur: 40, uiScale: 1, reduceMotion: false, showWeather: true, showSystem: true, showMusic: true }
contextBridge.exposeInMainWorld('prism', {
  setIgnoreMouse: (v) => { ignoreCalls.push(v) },
  getSettings: () => Promise.resolve(settings),
  setSettings: (p) => { calls.push(['setSettings', p]); settings = { ...settings, ...p }; return Promise.resolve(settings) },
  searchCities: (q) => { calls.push(['searchCities', q]); const all = [{ name: 'Manila', region: 'Metro Manila', country: 'Philippines', lat: 14.6, lon: 121 }, { name: 'Manchester', region: 'England', country: 'United Kingdom', lat: 53.5, lon: -2.2 }, { name: 'Mandaluyong', region: 'Metro Manila', country: 'Philippines', lat: 14.58, lon: 121.03 }]; return Promise.resolve(all.filter((c) => c.name.toLowerCase().startsWith(String(q).toLowerCase()))) },
  getWeather: (c) => { calls.push(['getWeather', c]); return Promise.resolve({ temp: 28, text: 'Clear', city: c && c.name }) },
  onOpenSettings: sub('open-settings'),
  mediaKey: rec('mediaKey'),
  update: { get: () => Promise.resolve({ status: 'current', version: '0.1.0', next: null, percent: 0, error: null }), check: rec('updateCheck', Promise.resolve({ status: 'checking' })), install: rec('updateInstall'), onChange: sub('update') },
  focus: rec('focus'), closeWindow: rec('closeWindow'), discordToggle: rec('discordToggle'), launch: rec('launch'), quit: rec('quit'),
  launchPin: rec('launchPin'), resolveApp: (lnk) => { calls.push(['resolveApp', lnk]); return Promise.resolve({ target: 'C:/fake/' + String(lnk).split('/').pop().replace('.lnk', '.exe') }) },
  exeIcon: () => Promise.resolve('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" rx="6" fill="%23e11"/></svg>'),
  listApps: () => Promise.resolve(apps), appIcon: (p) => Promise.resolve('data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><title>' + p + '</title></svg>')),
  openApp: rec('openApp'), webSearch: rec('webSearch'), power: rec('power'), takeFocus: rec('takeFocus'),
  hasTrayChevron: () => Promise.resolve(true), showHiddenIcons: rec('showHiddenIcons'),
  getThumbs: () => Promise.resolve({}), hasBattery: () => Promise.resolve(false),
  getAudio: () => Promise.resolve({ volume: 40, muted: false }),
  setVolume: (v) => { calls.push(['setVolume', v]); return Promise.resolve({ volume: v, muted: false }) },
  setMute: (m) => { calls.push(['setMute', m]); return Promise.resolve({ volume: 40, muted: m }) },
  getNet: () => Promise.resolve({ type: 'ethernet', name: 'Ethernet', connected: true }),
  shellKey: rec('shellKey'),
  onBlur: sub('blur'), onStats: sub('stats'), onWindows: sub('windows'), onNowPlaying: sub('nowplaying'),
})
contextBridge.exposeInMainWorld('__qa', {
  ignoreCalls: () => JSON.stringify(ignoreCalls), calls: () => JSON.stringify(calls), clear: () => { calls.length = 0 },
  emit: (ch, v) => { const errs = []; (subs[ch] || []).forEach((cb) => { try { cb(v) } catch (e) { errs.push(String(e && e.message)) } }); return errs.join('|') },
})
