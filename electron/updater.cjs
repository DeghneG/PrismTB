// Auto-update from GitHub Releases (electron-updater). Works for the installed (Setup) build only:
// a dev checkout and the portable build report "unsupported" and never touch the network.
const { app } = require('electron')

const SIX_HOURS = 6 * 60 * 60 * 1000

function supported() {
  return app.isPackaged && !process.env.PORTABLE_EXECUTABLE_FILE
}

// push(state) sends the state to every bar window. Returns { get, check, install }.
function initUpdater(push) {
  let state = { status: supported() ? 'idle' : 'unsupported', version: app.getVersion(), next: null, percent: 0, error: null }
  const set = (patch) => { state = { ...state, ...patch }; push(state) }
  const api = { get: () => state, check: async () => state, install: () => {} }
  if (!supported()) return api

  const { autoUpdater } = require('electron-updater')
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true // a downloaded update installs when PrismTB is quit
  autoUpdater.logger = null

  autoUpdater.on('checking-for-update', () => set({ status: 'checking', error: null }))
  autoUpdater.on('update-available', (i) => set({ status: 'downloading', next: i.version, percent: 0 }))
  autoUpdater.on('update-not-available', () => set({ status: 'current', next: null }))
  autoUpdater.on('download-progress', (p) => set({ status: 'downloading', percent: Math.round(p.percent || 0) }))
  autoUpdater.on('update-downloaded', (i) => set({ status: 'ready', next: i.version, percent: 100 }))
  autoUpdater.on('error', (e) => set({ status: 'error', error: String((e && e.message) || e).slice(0, 160) }))

  const check = async () => {
    if (state.status === 'checking' || state.status === 'downloading' || state.status === 'ready') return state
    try { await autoUpdater.checkForUpdates() } catch (e) { set({ status: 'error', error: String((e && e.message) || e).slice(0, 160) }) }
    return state
  }
  setTimeout(check, 20000) // not during startup
  setInterval(check, SIX_HOURS).unref()

  return {
    get: () => state,
    check,
    install: () => { if (state.status === 'ready') autoUpdater.quitAndInstall(false, true) },
  }
}

module.exports = { initUpdater, supported }
