# PrismTB failsafe: a tiny hidden helper that runs beside PrismTB and brings back the Windows taskbar when PrismTB can't.
# PrismTB writes a heartbeat file every 2 s while its bar is drawing. If PrismTB exits (crash, kill) or the heartbeat goes
# stale (frozen, not drawing), the Windows taskbar is shown again. PrismTB hides it again once its bar is healthy.
# -DryRun only logs what it would do (for tests).
param([int]$ParentPid, [string]$Heartbeat, [string]$Settings = '', [int]$StaleSec = 8, [string]$Log = '', [switch]$DryRun)

$ErrorActionPreference = 'SilentlyContinue'
function Note($s) { if ($Log) { Add-Content -Path $Log -Value ((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ') + ' failsafe: ' + $s) } }

if (-not $DryRun) {
  Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class PrismFailsafe {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public uint cbSize; public IntPtr hWnd; public uint msg; public uint edge; public RECT rc; public IntPtr lParam; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowW(string c, string t);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowExW(IntPtr p, IntPtr after, string c, string t);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetEx(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetEx(IntPtr h, int i, IntPtr v);
  static void Unghost(IntPtr h) { if (h == IntPtr.Zero) return; SetLayeredWindowAttributes(h, 0, 255, 2); SetEx(h, -20, (IntPtr)(GetEx(h, -20).ToInt64() & ~(0x80000L | 0x20L))); }
  [DllImport("shell32.dll")] static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  public static void Show(bool autoHideOff) {
    IntPtr p = FindWindowW("Shell_TrayWnd", null);
    Unghost(p); // PrismTB may have been killed while the taskbar was see-through
    if (p != IntPtr.Zero) ShowWindow(p, 8); // SW_SHOWNA: show without taking focus
    IntPtr h = IntPtr.Zero;
    for (int i = 0; i < 8; i++) { h = FindWindowExW(IntPtr.Zero, h, "Shell_SecondaryTrayWnd", null); if (h == IntPtr.Zero) break; Unghost(h); ShowWindow(h, 8); }
    if (autoHideOff && p != IntPtr.Zero) {
      var d = new APPBARDATA(); d.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA)); d.hWnd = p; d.edge = 3;
      d.lParam = (IntPtr)2; // ABS_ALWAYSONTOP only: auto-hide off, as it was before PrismTB
      SHAppBarMessage(10, ref d); // ABM_SETSTATE
    }
  }
}
'@
}

function Show-Taskbar($why) {
  # Undo auto-hide only if PrismTB turned it on (it saves taskbarRestoreTo = false while it holds the taskbar hidden).
  $off = $false
  try { $off = ((Get-Content -Raw $Settings | ConvertFrom-Json).taskbarRestoreTo -eq $false) } catch {}
  Note ("showing the Windows taskbar: " + $why + $(if ($DryRun) { ' (dry run)' } else { '' }))
  if (-not $DryRun) { [PrismFailsafe]::Show($off) }
}

$parent = Get-Process -Id $ParentPid
if (-not $parent) { Show-Taskbar 'PrismTB is not running'; exit }
Note ("watching PrismTB " + $ParentPid)
$stale = $false
$lastShow = [datetime]::MinValue
while ($true) {
  if ($parent.WaitForExit(1000)) { Show-Taskbar 'PrismTB closed'; exit } # doubles as the 1 s tick
  $age = 1e9
  try { $age = ((Get-Date) - (Get-Item $Heartbeat).LastWriteTime).TotalSeconds } catch {}
  if ($age -gt $StaleSec) {
    # PrismTB is running but its bar is not drawing (or PrismTB is frozen): keep the Windows taskbar up, re-checking every 5 s
    if (-not $stale -or ((Get-Date) - $lastShow).TotalSeconds -ge 5) {
      if (-not $stale) { Show-Taskbar ("no heartbeat for " + [int][math]::Min($age, 9999) + " s") } elseif (-not $DryRun) { [PrismFailsafe]::Show($false) }
      $lastShow = Get-Date
    }
    $stale = $true
  } elseif ($stale) { Note 'heartbeat is back'; $stale = $false }
}
