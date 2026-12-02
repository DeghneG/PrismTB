const { contextBridge, ipcRenderer } = require('electron')

const sub = (channel) => (cb) => {
  const h = (_e, v) => cb(v)
  ipcRenderer.on(channel, h)
  return () => ipcRenderer.removeListener(channel, h)
}

contextBridge.exposeInMainWorld('prism', {
  setIgnoreMouse: (ignore) => ipcRenderer.send('set-ignore-mouse', ignore),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  getWeather: (place) => ipcRenderer.invoke('weather', place),
  searchCities: (q) => ipcRenderer.invoke('geocode', q),
  focus: (hwnd) => ipcRenderer.send('focus', hwnd),
  discordToggle: (which) => ipcRenderer.send('discord:toggle', which),
  closeWindow: (hwnd) => ipcRenderer.send('window:close', hwnd),
  launch: (id) => ipcRenderer.send('launch', id),
  quit: () => ipcRenderer.send('quit'),
  update: {
    get: () => ipcRenderer.invoke('update:get'),
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.send('update:install'),
    onChange: (cb) => { const h = (_e, v) => cb(v); ipcRenderer.on('update', h); return () => ipcRenderer.removeListener('update', h) },
  },
  listApps: () => ipcRenderer.invoke('apps:list'),
  launchPin: (id) => ipcRenderer.send('pin:launch', id),
  resolveApp: (lnk) => ipcRenderer.invoke('apps:resolve', lnk),
  exeIcon: (p) => ipcRenderer.invoke('exe:icon', p),
  appIcon: (p) => ipcRenderer.invoke('apps:icon', p),
  openApp: (p) => ipcRenderer.send('apps:open', p),
  webSearch: (q) => ipcRenderer.send('web-search', q),
  power: (a) => ipcRenderer.send('power', a),
  takeFocus: () => ipcRenderer.send('take-focus'),
  getThumbs: (ids) => ipcRenderer.invoke('thumbs', ids),
  hasTrayChevron: () => ipcRenderer.invoke('tray:chevron'),
  showHiddenIcons: (x) => ipcRenderer.send('tray:overflow', x),
  hasBattery: () => ipcRenderer.invoke('battery:present'),
  getAudio: () => ipcRenderer.invoke('audio:get'),
  setVolume: (v) => ipcRenderer.invoke('audio:set', v),
  setMute: (m) => ipcRenderer.invoke('audio:mute', m),
  getNet: () => ipcRenderer.invoke('net:get'),
  shellKey: (w) => ipcRenderer.send('shell-key', w),
  onBlur: sub('blur'),
  onOpenSettings: sub('open-settings'),
  mediaKey: (k) => ipcRenderer.send('media:key', k),
  onStats: sub('stats'),
  onWindows: sub('windows'),
  onNowPlaying: sub('nowplaying'),
})
