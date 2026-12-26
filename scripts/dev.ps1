# Windows local development with the workspace-owned PostgreSQL cluster.
param([switch]$ProductionBuild)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:PYTHONPATH = "apps/api"
#Requires -Version 5.1
# Avoid replacing an active build, republishing data or overwriting its API log
# when this workspace is already running.
$ports = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |
  Where-Object { $_.Address.ToString() -in @("0.0.0.0", "127.0.0.1") } |
  Select-Object -ExpandProperty Port
if ($ports -contains 3000 -or $ports -contains 8000) {
  if (!$ProductionBuild -and $ports -contains 3000 -and $ports -contains 8000) {
    try {
      $spec = Invoke-RestMethod -Uri "http://localhost:3000/api/v1/openapi.json" -TimeoutSec 5 -MaximumRedirection 0
      $healthy = (Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/health" -TimeoutSec 3 -MaximumRedirection 0).status -eq "ok"
      if ($healthy -and $spec.info.title -eq "NULVARYX Academy" -and $spec.paths.'/api/v1/machines/start') {
        Write-Output "NULVARYX is already running. Open http://localhost:3000/labs or http://localhost:3000"
        Write-Output "To reload configuration or API changes, restart the existing launcher."
        return
      }
    } catch { Write-Verbose "The existing services did not pass the readiness check." }
  }
  throw "Port 3000 or 8000 is occupied. Stop the existing preview before starting another build or API."
}
if (!(Test-Path -LiteralPath .venv\Scripts\python.exe)) {
  python -m venv .venv
  if ($LASTEXITCODE) {throw "Python 3.14 is required"}
}
if (!(Test-Path -LiteralPath node_modules\next) -or !(Test-Path -LiteralPath node_modules\v86)) {
  npm ci
  if ($LASTEXITCODE) {throw "npm ci failed"}
}
& .venv\Scripts\python.exe -m pip install --quiet --disable-pip-version-check -r apps/api/requirements.txt -r tests/requirements.txt
if ($LASTEXITCODE) {throw "Dependency installation failed"}
& .\scripts\postgres.ps1
& .venv\Scripts\alembic.exe upgrade head
if ($LASTEXITCODE) {throw "Migration failed"}
& .venv\Scripts\python.exe -m nx.cli publish
if ($LASTEXITCODE) {throw "Catalog publication failed"}
if ($ProductionBuild) {
  npm run build
  if ($LASTEXITCODE) {throw "Build failed"}
}
$api = Start-Process -FilePath ".venv\Scripts\python.exe" -ArgumentList "-m uvicorn nx.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log" -WindowStyle Hidden -RedirectStandardOutput .local/dev-api.log -RedirectStandardError .local/dev-api-err.log -PassThru
try {
  $ready = $false
  for ($i=0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    if ($api.HasExited) { throw "API exited. See .local/dev-api-err.log" }
    try {
      $ready = (Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/v1/health" -TimeoutSec 2).status -eq "ok"
    } catch { $ready = $false }
    if ($ready) {break}
  }
  if (!$ready) { throw "API did not become ready" }
  Write-Output "Open http://localhost:3000"
  if ($ProductionBuild) { npm start } else { npm run dev }
} finally {
  if (!$api.HasExited) {
    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($api.Id)" | Where-Object { $_.CommandLine -like '*uvicorn nx.main:app*' }
    foreach ($child in $children) { Stop-Process -Id $child.ProcessId -ErrorAction SilentlyContinue }
    $api.Refresh()
    if (!$api.HasExited) { Stop-Process -Id $api.Id -ErrorAction SilentlyContinue }
  }
}
