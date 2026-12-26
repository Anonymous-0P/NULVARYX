param([switch]$Stop)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$localRoot = [IO.Path]::GetFullPath((Join-Path (Get-Location) ".local"))
$bin = Join-Path $localRoot "node_modules\@embedded-postgres\windows-x64\native\bin"
$data = Join-Path $localRoot "pg17"
$adminKey = Join-Path $localRoot "cluster-password"
$port = 55432
if ($Stop) {
  & "$bin\pg_ctl.exe" -D $data -m fast -w stop
  exit $LASTEXITCODE
}
if (!(Test-Path "$bin\pg_ctl.exe")) {
  npm install --prefix .local --ignore-scripts --no-audit --no-fund --save-exact @embedded-postgres/windows-x64@17.12.0-beta.19
  if ($LASTEXITCODE) { throw "Cannot install local postgres distribution" }
}
if (!(Test-Path $data)) {
  if (Test-Path .env) { throw "Found .env for another database. Use it directly or move it before bootstrapping local postgres." }
  $key = & .venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
  if ($LASTEXITCODE -or $key -notmatch '^[a-f0-9]{64}$') {throw "Cluster password generation failed"}
  Set-Content -LiteralPath $adminKey -Value $key -Encoding ascii
  & "$bin\initdb.exe" -D $data --username=nx_cluster --auth=scram-sha-256 --pwfile=$adminKey --encoding=UTF8 --locale=C
  if ($LASTEXITCODE) { throw "Database initialization failed" }
}
& "$bin\pg_ctl.exe" -D $data status | Out-Null
if ($LASTEXITCODE -ne 0) {
  & "$bin\pg_ctl.exe" -D $data -l "$localRoot\postgres.log" -o "-p $port -h 127.0.0.1" -w start
  if ($LASTEXITCODE) { throw "Check .local/postgres.log" }
}
if (!(Test-Path .env)) {
  & .venv\Scripts\python.exe scripts/bootstrap.py
  if ($LASTEXITCODE) { throw "Role setup failed" }
}
