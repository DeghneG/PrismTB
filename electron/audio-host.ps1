# Long-lived audio helper: the C# below is compiled once, then each line on stdin is answered with one JSON line.
# Commands: get | set <0-100> | mute <0|1>. Ends when stdin closes (PrismTB closes it after 30 s idle).
Add-Type -TypeDefinition @'
using System;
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
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, int activationParams, out IAudioEndpointVolume aev); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject { }
public class Audio {
  static IAudioEndpointVolume Vol() {
    var enumerator = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator;
    IMMDevice dev = null; enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
    IAudioEndpointVolume epv = null; var epvid = typeof(IAudioEndpointVolume).GUID;
    dev.Activate(ref epvid, 23, 0, out epv); return epv;
  }
  public static float Get() { float v = 0; Vol().GetMasterVolumeLevelScalar(out v); return v; }
  public static void Set(float v) { Vol().SetMasterVolumeLevelScalar(v, Guid.Empty); }
  public static bool GetMute() { bool m = false; Vol().GetMute(out m); return m; }
  public static void SetMute(bool m) { Vol().SetMute(m, Guid.Empty); }
}
'@

function Reply { @{ volume = [int][Math]::Round([Audio]::Get() * 100); muted = [Audio]::GetMute() } | ConvertTo-Json -Compress }
while (($line = [Console]::In.ReadLine()) -ne $null) {
  $p = $line.Trim() -split '\s+'
  try {
    switch ($p[0]) {
      'set'  { # doubles on purpose: with whole-number arguments PowerShell picks the integer overload and rounds 0.58 up to 1
      [Audio]::Set([Math]::Max(0.0, [Math]::Min(1.0, [double]$p[1] / 100.0))) }
      'mute' { [Audio]::SetMute($p[1] -eq '1') }
    }
    [Console]::Out.WriteLine((Reply))
  } catch { [Console]::Out.WriteLine('null') }
  [Console]::Out.Flush()
}
