<#
.SYNOPSIS
  One-time local database setup for PICKUPLY on Windows (native PostgreSQL install).

.DESCRIPTION
  - Locates psql.exe from the local PostgreSQL installation.
  - Asks once for the PostgreSQL superuser ("postgres") password (kept in memory only).
  - Creates (or updates) the application role with a randomly generated password and CREATEDB
    (CREATEDB lets Prisma create its temporary shadow database during migrations).
  - Creates the development database owned by that role.
  - Writes backend/api/.env from backend/api/.env.example with the generated DATABASE_URL
    and freshly generated JWT secrets.

  The generated secrets are written only to backend/api/.env, which is git-ignored.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\setup-database.ps1

.EXAMPLE
  # Regenerate the role password and overwrite an existing backend/api/.env
  powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\setup-database.ps1 -Force
#>
[CmdletBinding()]
param(
  [string]$DbHost = 'localhost',
  [int]$Port = 5432,
  [string]$SuperUser = 'postgres',
  [string]$AppUser = 'pickuply',
  [string]$Database = 'pickuply_dev',
  [switch]$Force
)

$ErrorActionPreference = 'Stop'

function New-Secret([int]$Bytes) {
  $buffer = New-Object byte[] $Bytes
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($buffer) } finally { $rng.Dispose() }
  # Alphanumeric only: safe inside URLs and SQL literals without escaping.
  return ([Convert]::ToBase64String($buffer) -replace '[^A-Za-z0-9]', '')
}

function Invoke-Psql([string]$Sql, [string]$Db = 'postgres') {
  $output = & $script:Psql -h $DbHost -p $Port -U $SuperUser -d $Db -v ON_ERROR_STOP=1 -tA -c $Sql
  if ($LASTEXITCODE -ne 0) { throw "psql failed while running: $($Sql.Split(' ')[0..2] -join ' ') ..." }
  return $output
}

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$apiDir = Join-Path $repoRoot 'backend\api'
$envExample = Join-Path $apiDir '.env.example'
$envFile = Join-Path $apiDir '.env'

if ((Test-Path $envFile) -and -not $Force) {
  Write-Host "backend\api\.env already exists. Nothing to do." -ForegroundColor Yellow
  Write-Host "Re-run with -Force to regenerate the database password and secrets."
  exit 0
}

# 1. Locate psql.exe (newest installed PostgreSQL version first)
$script:Psql = (Get-Command psql -ErrorAction SilentlyContinue).Source
if (-not $script:Psql) {
  $candidate = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
    Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending |
    Select-Object -First 1
  if (-not $candidate) { throw 'psql.exe not found. Install PostgreSQL or add its bin folder to PATH.' }
  $script:Psql = $candidate.FullName
}
Write-Host "Using $script:Psql"

# 2. Superuser password, kept in memory for this process only.
#    Non-interactive use: set the standard libpq variable PGPASSWORD before running the script.
if (-not $env:PGPASSWORD) {
  $secure = Read-Host -AsSecureString "Password for PostgreSQL user '$SuperUser'"
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

try {
  $null = Invoke-Psql 'SELECT 1'
  Write-Host 'Connected to PostgreSQL.' -ForegroundColor Green

  # 3. Application role
  $appPassword = New-Secret 24
  $roleExists = Invoke-Psql "SELECT 1 FROM pg_roles WHERE rolname = '$AppUser'"
  if ($roleExists -eq '1') {
    $null = Invoke-Psql "ALTER ROLE `"$AppUser`" WITH LOGIN CREATEDB PASSWORD '$appPassword'"
    Write-Host "Role '$AppUser' existed: password reset."
  } else {
    $null = Invoke-Psql "CREATE ROLE `"$AppUser`" WITH LOGIN CREATEDB PASSWORD '$appPassword'"
    Write-Host "Role '$AppUser' created."
  }

  # 4. Database
  $dbExists = Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = '$Database'"
  if ($dbExists -eq '1') {
    Write-Host "Database '$Database' already exists (kept as is)."
  } else {
    $null = Invoke-Psql "CREATE DATABASE `"$Database`" OWNER `"$AppUser`" ENCODING 'UTF8'"
    Write-Host "Database '$Database' created."
  }
  # PostgreSQL 15+ no longer grants CREATE on schema public to everyone.
  $null = Invoke-Psql "ALTER SCHEMA public OWNER TO `"$AppUser`"" $Database
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}

# 5. Write backend/api/.env
$databaseUrl = "postgresql://${AppUser}:${appPassword}@${DbHost}:${Port}/${Database}?schema=public"
$content = Get-Content $envExample -Raw -Encoding UTF8
$content = $content -replace '(?m)^DATABASE_URL=.*$', "DATABASE_URL=`"$databaseUrl`""
$content = $content -replace '(?m)^JWT_ACCESS_SECRET=.*$', "JWT_ACCESS_SECRET=$(New-Secret 48)"
$content = $content -replace '(?m)^TRACKING_TOKEN_SECRET=.*$', "TRACKING_TOKEN_SECRET=$(New-Secret 48)"
[IO.File]::WriteAllText($envFile, $content, (New-Object System.Text.UTF8Encoding $false))

Write-Host ''
Write-Host 'Done. backend\api\.env written (git-ignored).' -ForegroundColor Green
Write-Host 'Verify with:  pnpm --filter @pickuply/api db:check'
