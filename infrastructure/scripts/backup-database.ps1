<#
.SYNOPSIS
  Backs up the local development database (pickuply_dev) with pg_dump.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\backup-database.ps1
  Restore: pg_restore --clean --no-owner -d pickuply_dev <file>
#>
[CmdletBinding()]
param([string]$OutDir = (Join-Path $PSScriptRoot '..\..\backups'))

$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '..\..\backend\api\.env'
$line = Get-Content $envFile | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
if (-not $line) { throw 'DATABASE_URL not found in backend\api\.env' }
$url = ($line -replace '^DATABASE_URL=', '').Trim('"') -replace '\?.*$', ''

$pgDump = (Get-Command pg_dump -ErrorAction SilentlyContinue).Source
if (-not $pgDump) {
  $pgDump = (Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\pg_dump.exe' | Sort-Object FullName -Descending | Select-Object -First 1).FullName
}
New-Item -ItemType Directory -Force $OutDir | Out-Null
$file = Join-Path $OutDir ("pickuply_dev-{0}.dump" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
& $pgDump --format=custom --no-owner --file $file $url
if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed' }
Write-Host "Backup written to $file" -ForegroundColor Green
