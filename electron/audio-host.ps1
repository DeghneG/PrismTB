# Long-lived audio helper: the C# below is compiled once, then each line on stdin is answered with one JSON line.
# Commands:
#   get | set <0-100> | mute <0|1>          the speakers (default output device)
#   micmute <0|1>                          the microphone (default input device)
#   apps                                   one entry per program that has an audio session (the Windows volume mixer's list)
#   appvol <0-100> <program>               volume of every session of that program
#   appmute <0|1> <program>                mute / unmute every session of that program
# Every answer carries { volume, muted, micPresent, micMuted }; "apps" adds { apps: [...] }.
# -Fake keeps all of it in memory and never touches Windows audio: tests use it. Ends when stdin closes.
param([switch]$Fake)

if (-not $Fake) {
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int j();
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
}
[Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume {
  int SetMasterVolume(float fLevel, ref Guid ctx);
  int GetMasterVolume(out float pfLevel);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid ctx);
  int GetMute(out bool pbMute);
}
[Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl {
  int GetState(out int state);
}
[Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
  int a(); int b(); int c(); int d(); int e(); int f(); int g(); int h(); int i(); // the nine IAudioSessionControl methods
  int GetSessionIdentifier(out IntPtr id);
  int GetSessionInstanceIdentifier(out IntPtr id);
  int GetProcessId(out uint pid);
  [PreserveSig] int IsSystemSoundsSession();
}
[Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator {
  int GetCount(out int count);
  int GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
}
[Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
  int a(); int b(); // the two IAudioSessionManager methods
  int GetSessionEnumerator(out IAudioSessionEnumerator e);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject { }

public class AppAudio { public string Name; public string Path; public float Volume; public bool Muted; public bool Active; }

public class Audio {
  static IMMDevice Device(int flow) {
    var enumerator = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator;
    IMMDevice dev = null; enumerator.GetDefaultAudioEndpoint(flow, 1, out dev); return dev;
  }
  static IAudioEndpointVolume Vol(int flow) {
    object o = null; var id = typeof(IAudioEndpointVolume).GUID;
    Device(flow).Activate(ref id, 23, IntPtr.Zero, out o); return (IAudioEndpointVolume)o;
  }
  public static float Get() { float v = 0; Vol(0).GetMasterVolumeLevelScalar(out v); return v; }
  public static void Set(float v) { Vol(0).SetMasterVolumeLevelScalar(v, Guid.Empty); }
  public static bool GetMute() { bool m = false; Vol(0).GetMute(out m); return m; }
  public static void SetMute(bool m) { Vol(0).SetMute(m, Guid.Empty); }
  // microphone: flow 1 = capture. No input device at all throws, which means "no microphone".
  public static bool MicPresent() { try { Device(1); return true; } catch { return false; } }
  public static bool MicGetMute() { bool m = false; Vol(1).GetMute(out m); return m; }
  public static void MicSetMute(bool m) { Vol(1).SetMute(m, Guid.Empty); }

  static string Safe(Func<string> f) { try { return f(); } catch { return null; } }
  // Every audio session on the default output, grouped by program: one row per program name.
  static List<KeyValuePair<string, object>> Sessions() {
    object o = null; var id = typeof(IAudioSessionManager2).GUID;
    Device(0).Activate(ref id, 23, IntPtr.Zero, out o);
    var mgr = (IAudioSessionManager2)o; IAudioSessionEnumerator en; mgr.GetSessionEnumerator(out en);
    int n; en.GetCount(out n);
    var list = new List<KeyValuePair<string, object>>();
    for (int i = 0; i < n; i++) {
      object s; en.GetSession(i, out s);
      var c2 = (IAudioSessionControl2)s;
      if (c2.IsSystemSoundsSession() == 0) continue;
      uint pid; c2.GetProcessId(out pid);
      if (pid == 0) continue;
      string name = Safe(() => Process.GetProcessById((int)pid).ProcessName);
      if (name == null) continue;
      list.Add(new KeyValuePair<string, object>(name, s));
    }
    return list;
  }
  public static List<AppAudio> Apps() {
    var rows = new Dictionary<string, AppAudio>(StringComparer.OrdinalIgnoreCase);
    foreach (var kv in Sessions()) {
      var ctl = (IAudioSessionControl)kv.Value; int st; ctl.GetState(out st);
      if (st == 2) continue; // expired
      var vol = (ISimpleAudioVolume)kv.Value; float v; bool m; vol.GetMasterVolume(out v); vol.GetMute(out m);
      AppAudio a;
      if (!rows.TryGetValue(kv.Key, out a)) {
        a = new AppAudio(); a.Name = kv.Key; a.Volume = v; a.Muted = m; a.Active = st == 1;
        uint pid; ((IAudioSessionControl2)kv.Value).GetProcessId(out pid);
        a.Path = Safe(() => Process.GetProcessById((int)pid).MainModule.FileName);
        rows[kv.Key] = a;
      } else { a.Volume = Math.Max(a.Volume, v); a.Muted = a.Muted && m; a.Active = a.Active || st == 1; }
    }
    return new List<AppAudio>(rows.Values);
  }
  public static void SetApp(string name, float v, int mute) {
    foreach (var kv in Sessions()) {
      if (!string.Equals(kv.Key, name, StringComparison.OrdinalIgnoreCase)) continue;
      var vol = (ISimpleAudioVolume)kv.Value; var g = Guid.Empty;
      if (v >= 0) vol.SetMasterVolume(v, ref g);
      if (mute >= 0) vol.SetMute(mute == 1, ref g);
    }
  }
}
'@
}

# ---- the in-memory stand-in used by -Fake ----
$sim = @{ volume = 0.4; muted = $false; micPresent = $true; micMuted = $false
  apps = @(
    @{ Name = 'Spotify'; Path = 'C:\Fake\Spotify.exe'; Volume = 0.7; Muted = $false; Active = $true },
    @{ Name = 'Discord'; Path = 'C:\Fake\Discord.exe'; Volume = 1.0; Muted = $false; Active = $true },
    @{ Name = 'Riot Client'; Path = 'C:\Fake\Riot Client.exe'; Volume = 0.5; Muted = $true; Active = $false },
    @{ Name = 'chrome'; Path = 'C:\Fake\chrome.exe'; Volume = 0.3; Muted = $false; Active = $false }) }

function State {
  if ($Fake) { return @{ volume = [int][Math]::Round($sim.volume * 100); muted = $sim.muted; micPresent = $sim.micPresent; micMuted = $sim.micMuted } }
  $mp = [Audio]::MicPresent(); $mm = $false
  if ($mp) { try { $mm = [Audio]::MicGetMute() } catch { $mp = $false } }
  return @{ volume = [int][Math]::Round([Audio]::Get() * 100); muted = [Audio]::GetMute(); micPresent = $mp; micMuted = $mm }
}
function AppList {
  $rows = if ($Fake) { $sim.apps } else { [Audio]::Apps() }
  $out = @(); foreach ($a in $rows) { $out += @{ name = $a.Name; path = $a.Path; volume = [int][Math]::Round($a.Volume * 100); muted = [bool]$a.Muted; active = [bool]$a.Active } }
  # sound-making programs first, then by name
  return @($out | Sort-Object @{ Expression = { -[int]$_.active } }, @{ Expression = { $_.name } })
}
function Unit($n) { return [Math]::Max(0.0, [Math]::Min(1.0, [double]$n / 100.0)) }

while (($line = [Console]::In.ReadLine()) -ne $null) {
  $p = $line.Trim() -split '\s+'
  try {
    $extra = $null
    switch ($p[0]) {
      # doubles on purpose: with whole-number arguments PowerShell picks the integer overload and rounds 0.58 up to 1
      'set' { if ($Fake) { $sim.volume = Unit $p[1] } else { [Audio]::Set((Unit $p[1])) } }
      'mute' { if ($Fake) { $sim.muted = ($p[1] -eq '1') } else { [Audio]::SetMute($p[1] -eq '1') } }
      'micmute' { if ($Fake) { $sim.micMuted = ($p[1] -eq '1') } else { [Audio]::MicSetMute($p[1] -eq '1') } }
      'apps' { $extra = @{ apps = @(AppList) } }
      'appvol' {
        $name = ($p[2..($p.Length - 1)] -join ' ')
        if ($Fake) { foreach ($a in $sim.apps) { if ($a.Name -eq $name) { $a.Volume = Unit $p[1] } } } else { [Audio]::SetApp($name, [float](Unit $p[1]), -1) }
        $extra = @{ apps = @(AppList) }
      }
      'appmute' {
        $name = ($p[2..($p.Length - 1)] -join ' ')
        if ($Fake) { foreach ($a in $sim.apps) { if ($a.Name -eq $name) { $a.Muted = ($p[1] -eq '1') } } } else { [Audio]::SetApp($name, [float]-1, $(if ($p[1] -eq '1') { 1 } else { 0 })) }
        $extra = @{ apps = @(AppList) }
      }
    }
    $r = State
    if ($extra) { foreach ($k in $extra.Keys) { $r[$k] = $extra[$k] } }
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $r -Compress -Depth 4))
  } catch { [Console]::Out.WriteLine('null') }
  [Console]::Out.Flush()
}
