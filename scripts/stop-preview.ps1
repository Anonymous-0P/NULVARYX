# Stop only the recorded, workspace-launched preview processes.
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$base = (Get-Location).Path
foreach ($service in @("web","api")) {
  $file = Join-Path $base ".local\$service.pid"
  if (!(Test-Path -LiteralPath $file)) {continue}
  $serviceId = [int](Get-Content -LiteralPath $file)
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$serviceId"
  if (!$proc) {continue}
  $log = Join-Path $base $(if ($service -eq 'web') {'.local\prod.log'} else {'.local\api.log'})
  if (!(Test-Path -LiteralPath $log) -or $proc.CreationDate -gt (Get-Item -LiteralPath $file).LastWriteTime.AddSeconds(2)) {throw "Unrecognized process start time for $service"}
  if ($service -eq "web") {
    if ($proc.Name -ne "node.exe" -or $proc.CommandLine -notlike "*node_modules/next/dist/bin/next start apps/web --hostname 127.0.0.1*") {throw "Unrecognized web process"}
  } else {
    if ($proc.CommandLine -notlike "*$base\.venv\Scripts\python.exe*uvicorn nx.main:app*") {throw "Unrecognized API process"}
    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$serviceId" | Where-Object {$_.CommandLine -like "*$base\.venv\Scripts\python.exe*uvicorn nx.main:app*"}
    foreach ($child in $children) {Stop-Process -Id $child.ProcessId -ErrorAction SilentlyContinue}
  }
  Stop-Process -Id $serviceId -ErrorAction SilentlyContinue
  Write-Output "Stopped $service preview."
}
