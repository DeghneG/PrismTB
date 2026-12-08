// PrismTB failsafe: a tiny hidden helper that runs beside PrismTB and brings back the Windows taskbar when PrismTB can't.
// Same behaviour and arguments as failsafe.ps1, which it replaces (this uses a fraction of the memory).
// PrismTB writes a heartbeat file every 2 s while its bar is drawing. If PrismTB exits (crash, kill) or the heartbeat goes
// stale (frozen, not drawing), the Windows taskbar is shown again. PrismTB hides it again once its bar is healthy.
// -DryRun only logs what it would do (for tests).
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;

public static class Failsafe {
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] struct APPBARDATA { public uint cbSize; public IntPtr hWnd; public uint msg; public uint edge; public RECT rc; public IntPtr lParam; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowW(string c, string t);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowExW(IntPtr p, IntPtr after, string c, string t);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetEx(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetEx(IntPtr h, int i, IntPtr v);
  [DllImport("shell32.dll")] static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);

  static string log = "", settings = "";
  static bool dry;

  static void Note(string s) {
    if (log.Length == 0) return;
    try { File.AppendAllText(log, DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") + " failsafe: " + s + Environment.NewLine); } catch { }
  }
  static void Unghost(IntPtr h) {
    if (h == IntPtr.Zero) return;
    SetLayeredWindowAttributes(h, 0, 255, 2);
    SetEx(h, -20, (IntPtr)(GetEx(h, -20).ToInt64() & ~(0x80000L | 0x20L)));
  }
  static void Show(bool autoHideOff) {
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
  static void ShowTaskbar(string why) {
    // Undo auto-hide only if PrismTB turned it on (it saves taskbarRestoreTo = false while it holds the taskbar hidden).
    bool off = false;
    try { off = Regex.IsMatch(File.ReadAllText(settings), @"""taskbarRestoreTo""\s*:\s*false"); } catch { }
    Note("showing the Windows taskbar: " + why + (dry ? " (dry run)" : ""));
    if (!dry) Show(off);
  }

  public static int Main(string[] args) {
    int parentPid = 0, staleSec = 8; string heartbeat = "";
    for (int i = 0; i < args.Length; i++) {
      string a = args[i].ToLowerInvariant(); string next = i + 1 < args.Length ? args[i + 1] : "";
      if (a == "-parentpid") { int.TryParse(next, out parentPid); i++; }
      else if (a == "-heartbeat") { heartbeat = next; i++; }
      else if (a == "-settings") { settings = next; i++; }
      else if (a == "-stalesec") { int.TryParse(next, out staleSec); i++; }
      else if (a == "-log") { log = next; i++; }
      else if (a == "-dryrun") dry = true;
    }
    Process parent = null;
    try { parent = Process.GetProcessById(parentPid); } catch { }
    if (parent == null) { ShowTaskbar("PrismTB is not running"); return 0; }
    Note("watching PrismTB " + parentPid);
    bool stale = false; DateTime lastShow = DateTime.MinValue;
    while (true) {
      if (parent.WaitForExit(1000)) { ShowTaskbar("PrismTB closed"); return 0; } // doubles as the 1 s tick
      double age = 1e9;
      try { age = (DateTime.Now - File.GetLastWriteTime(heartbeat)).TotalSeconds; if (!File.Exists(heartbeat)) age = 1e9; } catch { }
      if (age > staleSec) {
        // PrismTB is running but its bar is not drawing (or PrismTB is frozen): keep the Windows taskbar up, re-checking every 5 s
        if (!stale || (DateTime.Now - lastShow).TotalSeconds >= 5) {
          if (!stale) ShowTaskbar("no heartbeat for " + (int)Math.Min(age, 9999) + " s"); else if (!dry) Show(false);
          lastShow = DateTime.Now;
        }
        stale = true;
      } else if (stale) { Note("heartbeat is back"); stale = false; }
    }
  }
}
