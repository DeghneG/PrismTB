param([int]$RootPid, [int]$Seconds = 25, [int]$Samples = 3)
# Sums private working set (what Task Manager shows as "Memory") across PrismTB's whole process tree.
function Get-Tree($root) {
  $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name
  $ids = @($root); $queue = @($root)
  while ($queue.Count) {
    $cur = $queue[0]; $queue = $queue[1..($queue.Count)] | Where-Object { $_ -ne $null }
    $kids = $all | Where-Object { $_.ParentProcessId -eq $cur } | ForEach-Object { $_.ProcessId }
    foreach ($k in $kids) { $ids += $k; $queue += $k }
  }
  $ids
}
Start-Sleep $Seconds
for ($i = 0; $i -lt $Samples; $i++) {
  $ids = Get-Tree $RootPid
  $perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $ids -contains $_.IDProcess }
  $rows = foreach ($r in $perf) { [pscustomobject]@{ Proc = $r.Name; PID = $r.IDProcess; PrivateMB = [math]::Round($r.WorkingSetPrivate / 1MB, 1); CPU = $r.PercentProcessorTime } }
  $total = [math]::Round(($rows | Measure-Object PrivateMB -Sum).Sum, 1)
  "sample $($i + 1): total private = $total MB across $($rows.Count) processes"
  if ($i -eq $Samples - 1) { $rows | Sort-Object PrivateMB -Descending | Format-Table -AutoSize | Out-String }
  Start-Sleep 4
}
