// A pinned app must be found running even when it runs from another folder than the one pinned (Discord, Slack).
import { buildDock, customPinId } from '../src/data.js'
const pins = [{ id: customPinId('C:/u/Discord/Update.exe'), label: 'Discord', exe: 'C:/u/Discord/Update.exe' }, { id: 'c:x', label: 'Chrome', exe: 'C:/c/chrome.exe' }]
const w = [{ id: 1, name: 'Discord', exe: 'C:/u/Discord/app-1.0.9/Discord.exe' }, { id: 2, name: 'Google Chrome', exe: 'C:/c2/chrome.exe' }, { id: 3, name: 'Slack', exe: 'C:/s/slack.exe' }]
const d = buildDock(w, 1, pins)
const ok = d.pinned[0].running && d.pinned[1].running && d.extras.length === 1 && d.extras[0].label === 'Slack'
console.log(ok ? 'PASS  pinned Discord/Chrome are matched, only Slack is an extra' : 'FAIL ' + JSON.stringify([d.pinned.map((p) => p.running), d.extras.map((e) => e.label)]))
process.exit(ok ? 0 : 1)
