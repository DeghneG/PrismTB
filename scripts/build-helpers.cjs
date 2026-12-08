// Compiles PrismTB's two small helper programs (electron/helpers/*.cs) into electron/helpers/bin/*.exe with the C# compiler
// that ships with Windows (.NET Framework 4). They replace two PowerShell helpers that each used about 65 MB of memory.
// Usage: node scripts/build-helpers.cjs   (runs before npm start / npm run dist)
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', 'electron', 'helpers')
const out = path.join(root, 'bin')
const csc = path.join(process.env.WINDIR || 'C:\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
if (process.platform !== 'win32' || !fs.existsSync(csc)) { console.log('build-helpers: no C# compiler here, skipping (PrismTB falls back to PowerShell)'); process.exit(0) }
fs.mkdirSync(out, { recursive: true })
for (const [src, exe, target] of [['audio-host.cs', 'audio-host.exe', 'exe'], ['failsafe.cs', 'failsafe.exe', 'winexe']]) {
  const from = path.join(root, src), to = path.join(out, exe)
  if (fs.existsSync(to) && fs.statSync(to).mtimeMs > fs.statSync(from).mtimeMs) continue // already up to date
  execFileSync(csc, ['/nologo', '/optimize+', '/target:' + target, '/platform:anycpu', '/out:' + to, from], { stdio: 'inherit' })
  console.log('build-helpers: built ' + exe)
}
