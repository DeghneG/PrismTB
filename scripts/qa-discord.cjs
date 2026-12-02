// Focused QA for the Discord mute/deafen shortcuts. Never presses real keys. Usage: electron scripts/qa-discord.cjs
const { app, BrowserWindow } = require('electron')
const path = require('path')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const { codeToVk, validCombo, sendCombo } = require('../electron/winctl.cjs')
app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const test = async (name, fn) => { try { results.push([name, (await fn()) === false ? 'FAIL' : 'PASS']) } catch (e) { results.push([name, 'FAIL ' + String(e.message || e).slice(0, 80)]) } }

  // ---- key mapping (pure) ----
  await test('keys: letters, digits, F-keys, numpad and punctuation map to Windows key codes', async () =>
    codeToVk('KeyM') === 0x4d && codeToVk('Digit5') === 0x35 && codeToVk('F9') === 0x78 && codeToVk('F24') === 0x87 && codeToVk('Numpad3') === 0x63 && codeToVk('Backquote') === 0xc0)
  await test('keys: modifiers, Escape, the Windows key and junk are not accepted as the main key', async () =>
    ['ControlLeft', 'ShiftLeft', 'MetaLeft', 'Escape', 'Enter', '', null, 5, 'KeyMM', 'F25'].every((c) => codeToVk(c) === null))
  await test('keys: only well-formed combos are valid', async () =>
    validCombo({ ctrl: true, shift: true, alt: false, code: 'KeyM' }) && !validCombo({ ctrl: 1, shift: true, alt: false, code: 'KeyM' }) && !validCombo({ ctrl: true, shift: true, alt: false, code: 'Escape' }) && !validCombo(null) && !validCombo('Ctrl+M'))
  await test('keys: an invalid combo presses nothing and reports false', async () => (await sendCombo({ ctrl: true, shift: false, alt: false, code: 'Escape' })) === false && (await sendCombo(undefined)) === false)

  // ---- UI ----
  const win = new BrowserWindow({ width: 1440, height: 900, show: true, x: 0, y: 0, webPreferences: { preload: path.join(__dirname, 'qa-preload.cjs'), contextIsolation: true, backgroundThrottling: false, partition: 'qd-' + Date.now() } })
  const errors = []
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message) })
  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  const js = (c) => win.webContents.executeJavaScript(c).catch((e) => { console.log('JS FAILED:', c.trim().slice(0, 100), '->', e.message); throw e })
  await wait(2500)
  await js(`window.byLabel = (l) => document.querySelector('[aria-label="' + l + '"]'); window.calls = () => JSON.parse(window.__qa.calls()); undefined`)
  await js(`undefined; __qa.emit('windows', { windows: [
    { id: 11, title: 'Docs', name: 'File Explorer', exe: 'C:\\\\Windows\\\\explorer.exe' },
    { id: 15, title: 'General | Friends - Discord', name: 'Discord', exe: 'C:\\\\Users\\\\x\\\\AppData\\\\Local\\\\Discord\\\\app-1\\\\Discord.exe' } ], activeId: 11 })`)
  await wait(500)
  const hoverDiscord = () => js(`document.querySelectorAll('.slot.hov').forEach(s => s.classList.remove('hov')); byLabel('Discord').closest('.slot').classList.add('hov'); undefined`)
  const fire = (label, init) => js(`byLabel(${JSON.stringify(label)}).dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, ${JSON.stringify(init)})))`)
  const has = (...needle) => js(`calls().some(c => ${JSON.stringify(needle)}.every((n, i) => JSON.stringify(c[i]) === JSON.stringify(n)))`)
  const lastSaved = () => js(`(() => { const c = calls().filter(x => x[0] === 'setSettings' && x[1].discordKeys); return c.length ? JSON.stringify(c[c.length - 1][1].discordKeys) : 'none' })()`)

  await hoverDiscord(); await wait(300)
  await test('card: with no shortcuts set, Discord offers "Set up Mute and Deafen"', async () => js(`!!document.querySelector('.slot.hov .pv-setup')`))
  await test('card: other apps never show Discord buttons', async () => js(`(() => { document.querySelectorAll('.slot.hov').forEach(s => s.classList.remove('hov')); byLabel('File Explorer').closest('.slot').classList.add('hov'); return !document.querySelector('.slot.hov .pv-setup') && !document.querySelector('.slot.hov .pv-actions') })()`))
  await hoverDiscord()
  await test('card: the setup button opens the settings panel', async () => { await js(`document.querySelector('.slot.hov .pv-setup').click()`); await wait(500); return js(`!!document.querySelector('.settings')`) })

  await test('settings: the Discord section has Mute and Deafen shortcut fields, both "Not set"', async () => js(`byLabel('Mute shortcut').textContent === 'Not set' && byLabel('Deafen shortcut').textContent === 'Not set'`))
  await test('settings: clicking a field starts listening', async () => { await js(`byLabel('Mute shortcut').click()`); await wait(150); return js(`byLabel('Mute shortcut').textContent.includes('Press the keys')`) })
  await test('settings: pressing only a modifier keeps listening', async () => { await fire('Mute shortcut', { key: 'Control', code: 'ControlLeft', ctrlKey: true }); await wait(100); return js(`byLabel('Mute shortcut').textContent.includes('Press the keys')`) })
  await test('settings: Ctrl+Shift+M is saved as the Mute shortcut and shown', async () => {
    await fire('Mute shortcut', { key: 'M', code: 'KeyM', ctrlKey: true, shiftKey: true }); await wait(300)
    return JSON.parse(await lastSaved()).mute?.code === 'KeyM' && (await js(`byLabel('Mute shortcut').textContent`)) === 'Ctrl+Shift+M'
  })
  await test('settings: Escape cancels listening without saving', async () => { await js(`byLabel('Deafen shortcut').click()`); await wait(100); await fire('Deafen shortcut', { key: 'Escape', code: 'Escape' }); await wait(150); return (await js(`byLabel('Deafen shortcut').textContent`)) === 'Not set' && !!(await js(`!!document.querySelector('.settings')`)) })
  await test('settings: the Windows key is refused', async () => { await js(`byLabel('Deafen shortcut').click()`); await wait(100); await fire('Deafen shortcut', { key: 'D', code: 'KeyD', metaKey: true }); await wait(150); return (await js(`byLabel('Deafen shortcut').textContent`)).includes('Press the keys') })
  await test('settings: Ctrl+Shift+D is saved as the Deafen shortcut', async () => { await fire('Deafen shortcut', { key: 'D', code: 'KeyD', ctrlKey: true, shiftKey: true }); await wait(300); const k = JSON.parse(await lastSaved()); return k.deafen?.code === 'KeyD' && k.mute?.code === 'KeyM' })

  await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(400)
  await hoverDiscord(); await wait(300)
  await test('card: with both set, Discord shows Mute and Deafen buttons (not the setup link)', async () => js(`!!document.querySelector('.slot.hov [aria-label="Toggle mute"]') && !!document.querySelector('.slot.hov [aria-label="Toggle deafen"]') && !document.querySelector('.slot.hov .pv-setup')`))
  await test('card: Mute asks the app to press the saved Mute shortcut', async () => { await js(`document.querySelector('.slot.hov [aria-label="Toggle mute"]').click()`); return has('discordToggle', 'mute') })
  await test('card: Deafen asks the app to press the saved Deafen shortcut', async () => { await js(`document.querySelector('.slot.hov [aria-label="Toggle deafen"]').click()`); return has('discordToggle', 'deafen') })
  await test('card: the buttons never carry the keys themselves (the app reads them from saved settings)', async () => js(`calls().filter(c => c[0] === 'discordToggle').every(c => c.length === 2 && (c[1] === 'mute' || c[1] === 'deafen'))`))

  await js(`window.dispatchEvent(new CustomEvent('x'))`)
  await js(`byLabel('Prism settings').click()`); await wait(500)
  await test('settings: Backspace clears a saved shortcut', async () => { await js(`byLabel('Mute shortcut').click()`); await wait(100); await fire('Mute shortcut', { key: 'Backspace', code: 'Backspace' }); await wait(300); return JSON.parse(await lastSaved()).mute === null && (await js(`byLabel('Mute shortcut').textContent`)) === 'Not set' })
  await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await wait(400)
  await hoverDiscord(); await wait(300)
  await test('card: with only Deafen set, only the Deafen button shows', async () => js(`!document.querySelector('.slot.hov [aria-label="Toggle mute"]') && !!document.querySelector('.slot.hov [aria-label="Toggle deafen"]')`))

  const fails = results.filter(([, r]) => r !== 'PASS')
  console.log('\n' + results.map(([n, r]) => `${r === 'PASS' ? 'PASS' : 'FAIL'}  ${n}${r === 'PASS' ? '' : '  -> ' + r}`).join('\n'))
  console.log(`\n${results.length - fails.length}/${results.length} passed; console errors: ${errors.length}`)
  errors.slice(0, 3).forEach((e) => console.log('  console.error:', e.slice(0, 140)))
  app.exit(fails.length ? 1 : 0)
})
