// PrismTB audio helper: one small program answers one JSON line per command on stdin (same commands as audio-host.ps1,
// which it replaces: this uses about a fifth of the memory). "-Fake" keeps everything in memory for tests.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;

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

public static class Program {
  static bool fake;
  static float simVolume = 0.4f; static bool simMuted = false, simMicMuted = false;
  static List<AppAudio> simApps = new List<AppAudio> {
    new AppAudio { Name = "Spotify", Path = @"C:\Fake\Spotify.exe", Volume = 0.7f, Muted = false, Active = true },
    new AppAudio { Name = "Discord", Path = @"C:\Fake\Discord.exe", Volume = 1.0f, Muted = false, Active = true },
    new AppAudio { Name = "Riot Client", Path = @"C:\Fake\Riot Client.exe", Volume = 0.5f, Muted = true, Active = false },
    new AppAudio { Name = "chrome", Path = @"C:\Fake\chrome.exe", Volume = 0.3f, Muted = false, Active = false } };

  static float Unit(string s) { double n; double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out n); return (float)Math.Max(0.0, Math.Min(1.0, n / 100.0)); }
  static string Q(string s) {
    if (s == null) return "null";
    var b = new StringBuilder("\"");
    foreach (char c in s) {
      if (c == '"') b.Append("\\\""); else if (c == '\\') b.Append("\\\\");
      else if (c < 32) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c);
    }
    return b.Append('"').ToString();
  }
  static string B(bool v) { return v ? "true" : "false"; }
  static int Pct(float v) { return (int)Math.Round(v * 100.0, MidpointRounding.ToEven); }

  static string State() {
    if (fake) return "\"volume\":" + Pct(simVolume) + ",\"muted\":" + B(simMuted) + ",\"micPresent\":true,\"micMuted\":" + B(simMicMuted);
    bool mp = Audio.MicPresent(), mm = false;
    if (mp) { try { mm = Audio.MicGetMute(); } catch { mp = false; } }
    return "\"volume\":" + Pct(Audio.Get()) + ",\"muted\":" + B(Audio.GetMute()) + ",\"micPresent\":" + B(mp) + ",\"micMuted\":" + B(mm);
  }
  static string AppList() {
    var rows = fake ? simApps : Audio.Apps();
    rows = new List<AppAudio>(rows);
    // sound-making programs first, then by name
    rows.Sort((a, b) => a.Active != b.Active ? (a.Active ? -1 : 1) : string.Compare(a.Name, b.Name, StringComparison.OrdinalIgnoreCase));
    var s = new StringBuilder("\"apps\":[");
    for (int i = 0; i < rows.Count; i++) {
      var a = rows[i]; if (i > 0) s.Append(',');
      s.Append("{\"name\":").Append(Q(a.Name)).Append(",\"path\":").Append(Q(a.Path)).Append(",\"volume\":").Append(Pct(a.Volume)).Append(",\"muted\":").Append(B(a.Muted)).Append(",\"active\":").Append(B(a.Active)).Append('}');
    }
    return s.Append(']').ToString();
  }

  [STAThread]
  public static int Main(string[] args) {
    foreach (var a in args) if (string.Equals(a, "-Fake", StringComparison.OrdinalIgnoreCase) || a == "--fake") fake = true;
    var stdout = new System.IO.StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)); stdout.AutoFlush = true;
    string line;
    while ((line = Console.In.ReadLine()) != null) {
      var p = line.Trim().Split(new[] { ' ', '	' }, StringSplitOptions.RemoveEmptyEntries);
      try {
        string extra = null;
        string cmd = p.Length > 0 ? p[0] : "";
        string name = p.Length > 2 ? string.Join(" ", p, 2, p.Length - 2) : "";
        string arg = p.Length > 1 ? p[1] : "";
        switch (cmd) {
          case "set": if (fake) simVolume = Unit(arg); else Audio.Set(Unit(arg)); break;
          case "mute": if (fake) simMuted = arg == "1"; else Audio.SetMute(arg == "1"); break;
          case "micmute": if (fake) simMicMuted = arg == "1"; else Audio.MicSetMute(arg == "1"); break;
          case "apps": extra = AppList(); break;
          case "appvol":
            if (fake) { foreach (var a in simApps) if (a.Name == name) a.Volume = Unit(arg); } else Audio.SetApp(name, Unit(arg), -1);
            extra = AppList(); break;
          case "appmute":
            if (fake) { foreach (var a in simApps) if (a.Name == name) a.Muted = arg == "1"; } else Audio.SetApp(name, -1f, arg == "1" ? 1 : 0);
            extra = AppList(); break;
        }
        var r = "{" + State() + (extra != null ? "," + extra : "") + "}";
        stdout.WriteLine(r);
      } catch { stdout.WriteLine("null"); }
    }
    return 0;
  }
}
