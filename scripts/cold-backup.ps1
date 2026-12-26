# Offline backup for the workspace-owned Windows cluster only. Stop web/API first on shared machines.
param([switch]$CheckRestore)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$localRoot = (Resolve-Path -LiteralPath ".local").Path
$pg = Join-Path $localRoot 'node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe'
$data = Join-Path $localRoot "pg17"
if (!(Test-Path -LiteralPath "$data\PG_VERSION") -or (Get-Content "$data\PG_VERSION") -ne '17') {throw "Expected the local PostgreSQL 17 data directory"}
if ((Get-ChildItem -Force "$data\pg_tblspc").Count -or (Get-Item "$data\pg_wal").LinkType) {throw "External storage is unsupported"}
$root = Join-Path $localRoot "backups"
New-Item -ItemType Directory -Path $root -Force | Out-Null
$name = "cluster-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
$archive = Join-Path $root "$name.zip"
& $pg -D $data -m fast -w stop
if ($LASTEXITCODE) {throw "Cannot stop the local cluster for a consistent copy"}
try {
  [System.IO.Compression.ZipFile]::CreateFromDirectory($data,$archive)
} finally {
  & $pg -D $data -l "$localRoot\postgres.log" -o "-p 55432 -h 127.0.0.1" -w start
  if ($LASTEXITCODE) {throw "Restart the local cluster using scripts/postgres.ps1"}
}
Write-Output "Private cold backup created in $archive"
if ($CheckRestore) {
  $copy = Join-Path $root "$name-restore"
  if (Test-Path -LiteralPath $copy) {throw "Restore path already exists"}
  [System.IO.Compression.ZipFile]::ExtractToDirectory($archive,$copy)
  & $pg -D $copy -l "$localRoot\restore.log" -o "-p 55433 -h 127.0.0.1" -w start
  if ($LASTEXITCODE) {throw "Restore instance failed to start"}
  try {
    & .venv\Scripts\python.exe scripts/check_restore.py
    if ($LASTEXITCODE) {throw "Table comparison failed"}
  } finally {
    & $pg -D $copy -m fast -w stop
    if ($LASTEXITCODE) {throw "Stop the restore instance manually. Temporary directory retained."}
    $resolved = (Resolve-Path -LiteralPath $copy).Path
    $expected = [IO.Path]::GetFullPath((Join-Path (Get-Location) ".local\backups\$name-restore"))
    if ($resolved -eq $expected -and !(Get-Item -LiteralPath $resolved).LinkType -and !(Test-Path "$resolved\postmaster.pid")) {
      Remove-Item -LiteralPath $resolved -Recurse -Force
    }
  }
}
