param([int]$X, [int]$Y, [string]$Out = '', [int]$ShotX = 0, [int]$ShotY = 0, [int]$ShotW = 800, [int]$ShotH = 400, [int]$WaitMs = 1200, [switch]$Right)
# Moves the real cursor, left-clicks with real mouse input, then optionally screenshots a region (live click tests).
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Name M -Namespace P -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, int e);'
[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(($X - 6), $Y)
Start-Sleep -Milliseconds 120
[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point($X, $Y)
foreach ($i in 1..4) { [P.M]::mouse_event(1, 2, 0, 0, 0); Start-Sleep -Milliseconds 40; [P.M]::mouse_event(1, -2, 0, 0, 0); Start-Sleep -Milliseconds 40 }
Start-Sleep -Milliseconds 200
if ($Right) { [P.M]::mouse_event(8, 0, 0, 0, 0); Start-Sleep -Milliseconds 60; [P.M]::mouse_event(16, 0, 0, 0, 0) } else { [P.M]::mouse_event(2, 0, 0, 0, 0); Start-Sleep -Milliseconds 60; [P.M]::mouse_event(4, 0, 0, 0, 0) }
Start-Sleep -Milliseconds $WaitMs
if ($Out) {
  $bmp = New-Object System.Drawing.Bitmap $ShotW, $ShotH
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($ShotX, $ShotY, 0, 0, $bmp.Size)
  $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
