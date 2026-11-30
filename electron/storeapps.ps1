# Lists Microsoft Store / packaged (MSIX) apps that appear in the Start menu, with a logo file when the package has one.
# Output: JSON array of { name, appId, logo }. Read-only.
$ErrorActionPreference = 'SilentlyContinue'
$packages = @{}
Get-AppxPackage | ForEach-Object { $packages[$_.PackageFamilyName] = $_.InstallLocation }

$out = foreach ($a in (Get-StartApps)) {
  if ($a.AppID -notmatch '!') { continue }            # only packaged apps; classic apps already come from Start Menu shortcuts
  $family = ($a.AppID -split '!')[0]
  $appKey = ($a.AppID -split '!')[1]
  $logo = $null
  $plate = $null
  $dir = $packages[$family]
  if ($dir -and (Test-Path "$dir\AppxManifest.xml")) {
    try {
      [xml]$m = Get-Content "$dir\AppxManifest.xml"
      $node = $m.Package.Applications.Application | Where-Object { $_.Id -eq $appKey } | Select-Object -First 1
      if (-not $node) { $node = $m.Package.Applications.Application | Select-Object -First 1 }
      $plate = @($node.VisualElements.BackgroundColor)[0]
      $rel = $node.VisualElements.Square44x44Logo
      if (-not $rel) { $rel = $node.VisualElements.Square150x150Logo }
      if ($rel) {
        $base = Join-Path $dir $rel
        $folder = Split-Path $base -Parent
        $stem = [IO.Path]::GetFileNameWithoutExtension($base)
        $cands = Get-ChildItem -Path $folder -Filter "$stem*.png" | Sort-Object Length -Descending
        # prefer a plain (not "targetsize-..altform-unplated" light variants) large logo
        $pick = $cands | Where-Object { $_.Name -match 'scale-(200|150|100)' -or $_.Name -match 'targetsize-(48|44|32)\.' } | Select-Object -First 1
        if (-not $pick) { $pick = $cands | Select-Object -First 1 }
        if ($pick) { $logo = $pick.FullName }
      }
    } catch {}
  }
  [pscustomobject]@{ name = $a.Name; appId = $a.AppID; logo = $logo; plate = $plate }
}
@($out) | ConvertTo-Json -Compress
