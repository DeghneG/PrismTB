// Starts the failsafe helper (failsafe.ps1) beside PrismTB. Shared by main.cjs and scripts/qa-failsafe.cjs, so the test
// launches it exactly as the app does.
//
// The helper must outlive PrismTB, which rules out the obvious ways to start it:
//  - a plain child is put in Node's job object and is killed together with PrismTB;
//  - a 'detached' PowerShell gets no console and quits at once without running the script.
// So a short-lived PowerShell starts it with Start-Process: the helper then sits outside the job, has a hidden console of its
// own, and isn't PrismTB's child (Task Manager's "End task" on PrismTB doesn't take it along).
const { spawn } = require('child_process')

function startFailsafe({ script, exe, parentPid, heartbeat, settings, log, staleSec, dryRun }) {
  const args = [...(exe ? [] : ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script]), '-ParentPid', String(parentPid),
    '-Heartbeat', heartbeat, '-Settings', settings, '-Log', log]
  if (staleSec) args.push('-StaleSec', String(staleSec))
  if (dryRun) args.push('-DryRun')
  const argLine = args.map((a) => '"' + String(a).replace(/"/g, '') + '"').join(' ').replace(/'/g, "''")
  const launcher = "Start-Process -FilePath '" + (exe || 'powershell.exe').replace(/'/g, "''") + "' -WindowStyle Hidden -ArgumentList '" + argLine + "'"
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(launcher, 'utf16le').toString('base64')],
    { stdio: 'ignore', windowsHide: true })
  p.unref()
  return p
}

module.exports = { startFailsafe }
