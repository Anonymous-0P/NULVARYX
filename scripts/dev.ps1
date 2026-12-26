# Windows local development with the workspace-owned PostgreSQL cluster.
param([switch]$ProductionBuild)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:PYTHONPATH = "apps/api"
if ($PSVersionTable.PSVersion.Major -lt 7) {throw "Run with PowerShell 7 or newer."}
if (!(Test-Path -LiteralPath .venv\Scripts\python.exe)) {
  python -m venv .venv
  if ($LASTEXITCODE) {throw "Python 3.14 is required"}
}
if (!(Test-Path -LiteralPath node_modules\next)) {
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
