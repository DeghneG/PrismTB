param([string]$Out, [int]$X = 0, [int]$Y = 0, [int]$W = 1920, [int]$H = 200, [int]$MoveX = -1, [int]$MoveY = -1, [int]$WaitMs = 1500)
# Screenshots a region of the real desktop, optionally moving the real cursor first (for hover tests).
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -Name M -Namespace P -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, int e);'
if ($MoveX -ge 0) {
  [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point(($MoveX - 5), $MoveY)
  Start-Sleep -Milliseconds 150
  [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point($MoveX, $MoveY)
  # Real relative moves so the browser sees genuine mouse input (needed to leave click-through).
  foreach ($i in 1..6) { [P.M]::mouse_event(1, 2, 0, 0, 0); Start-Sleep -Milliseconds 40; [P.M]::mouse_event(1, -2, 0, 0, 0); Start-Sleep -Milliseconds 40 }
  Start-Sleep -Milliseconds $WaitMs
}
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($X, $Y, 0, 0, $bmp.Size)
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
