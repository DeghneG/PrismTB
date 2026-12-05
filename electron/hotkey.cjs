// Turns the settings panel's saved key combo ({ ctrl, shift, alt, code }) into an Electron global-shortcut string.
// A global shortcut with no Ctrl or Alt (a bare letter) would steal that key from every program, so those are refused;
// function keys are fine on their own.
const FN = /^F([1-9]|1[0-9]|2[0-4])$/
const NAMED = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Space: 'Space' }

function keyOf(code) {
  if (typeof code !== 'string') return null
  let m
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1]
  if ((m = /^Digit([0-9])$/.exec(code))) return m[1]
  if ((m = /^Numpad([0-9])$/.exec(code))) return 'num' + m[1]
  if (FN.test(code)) return code
  return NAMED[code] || null
}

function comboToAccelerator(c) {
  if (!c || typeof c !== 'object') return null
  const key = keyOf(c.code)
  if (!key) return null
  if (!(c.ctrl || c.alt) && !FN.test(c.code)) return null
  return [c.ctrl && 'Control', c.alt && 'Alt', c.shift && 'Shift', key].filter(Boolean).join('+')
}

module.exports = { comboToAccelerator }
