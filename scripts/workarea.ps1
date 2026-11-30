Add-Type -AssemblyName System.Windows.Forms
$r = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
"{0}x{1} y={2}" -f $r.Width, $r.Height, $r.Y
