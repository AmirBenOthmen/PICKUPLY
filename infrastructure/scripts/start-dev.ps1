# PICKUPLY - prepare local development for testing on a phone (native tools only).
#
# What it does:
#   1. Detects this PC's local network (Wi-Fi / Ethernet) IPv4 address.
#   2. Writes apps\customer-mobile\.env and apps\staff-mobile\.env (git-ignored) with
#      EXPO_PUBLIC_API_URL=http://<IP>:3000, keeping any other value already there.
#   3. Updates backend\api\.env so the API listens on the network and builds image / QR links
#      that the phone can open (HOST, PUBLIC_API_URL, PUBLIC_TRACKING_BASE_URL). Secrets untouched.
#   4. Checks PostgreSQL and port 3000, then prints the exact commands to start every app.
#
# Usage (from the repository root):
#   powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\start-dev.ps1
#   ... -Ip 192.168.1.23     force an address (several network cards, VPN...)
#   ... -Launch              also open the API, the dashboard and both Expo apps in new windows
#
# This file must stay ASCII-only (Windows PowerShell 5.1 reads UTF-8 without BOM as ANSI).

[CmdletBinding()]
param(
    [string]$Ip,
    [switch]$Launch
)

$ErrorActionPreference = 'Stop'
$Root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Step([string]$Text) { Write-Host "`n==> $Text" -ForegroundColor Cyan }
function Write-Ok([string]$Text) { Write-Host "    [OK] $Text" -ForegroundColor Green }
function Write-Warn([string]$Text) { Write-Host "    [!]  $Text" -ForegroundColor Yellow }

function Test-PrivateIPv4([string]$Address) {
    return $Address -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'
}

function Get-LanAddress {
    # Preferred: the adapter that has a default gateway (the one connected to the router),
    # excluding virtual adapters (WSL, Hyper-V, VirtualBox, VPN).
    $virtual = 'vEthernet|VirtualBox|VMware|Hyper-V|WSL|Loopback|Bluetooth|TAP|Tailscale|ZeroTier'
    $configs = Get-NetIPConfiguration -ErrorAction SilentlyContinue |
        Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceAlias -notmatch $virtual }
    foreach ($c in $configs) {
        foreach ($a in $c.IPv4Address) {
            if (Test-PrivateIPv4 $a.IPAddress) { return $a.IPAddress }
        }
    }
    # Fallback: any private IPv4 address on a physical adapter.
    $any = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { (Test-PrivateIPv4 $_.IPAddress) -and $_.InterfaceAlias -notmatch $virtual } |
        Select-Object -First 1
    if ($any) { return $any.IPAddress }
    return $null
}

# Sets KEY=VALUE in a .env file: replaces the existing line or appends it. Never prints values
# of other keys. Writes UTF-8 without BOM (a BOM would corrupt the first variable name).
function Set-EnvValue([string]$Path, [string]$Key, [string]$Value) {
    $lines = @()
    if (Test-Path $Path) { $lines = @([System.IO.File]::ReadAllLines($Path)) }
    $found = $false
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match "^\s*$([regex]::Escape($Key))\s*=") {
            $lines[$i] = "$Key=$Value"
            $found = $true
        }
    }
    if (-not $found) { $lines += "$Key=$Value" }
    # LF line endings, like every other file of the repository.
    [System.IO.File]::WriteAllText($Path, (($lines -join "`n") + "`n"), $Utf8NoBom)
}

function Initialize-EnvFile([string]$Dir) {
    $envFile = Join-Path $Dir '.env'
    $example = Join-Path $Dir '.env.example'
    if (-not (Test-Path $envFile) -and (Test-Path $example)) {
        Copy-Item $example $envFile
    }
    return $envFile
}

# ---------------------------------------------------------------------------------------------
Write-Step 'Local network address'
if (-not $Ip) { $Ip = Get-LanAddress }
if (-not $Ip) {
    Write-Warn 'No Wi-Fi/Ethernet address found. Connect this PC to the same Wi-Fi as the phone,'
    Write-Warn 'or pass it explicitly: -Ip 192.168.x.y  (see "ipconfig").'
    exit 1
}
Write-Ok "This PC is reachable at $Ip (the phone must be on the same Wi-Fi)"
$ApiUrl = "http://${Ip}:3000"

# ---------------------------------------------------------------------------------------------
Write-Step 'Mobile apps configuration (.env, git-ignored)'
foreach ($app in @('customer-mobile', 'staff-mobile')) {
    $file = Initialize-EnvFile (Join-Path $Root "apps\$app")
    Set-EnvValue $file 'EXPO_PUBLIC_API_URL' $ApiUrl
    Write-Ok "apps\$app\.env  EXPO_PUBLIC_API_URL=$ApiUrl"
}

# ---------------------------------------------------------------------------------------------
Write-Step 'API configuration (backend\api\.env)'
$apiEnv = Join-Path $Root 'backend\api\.env'
if (-not (Test-Path $apiEnv)) {
    Write-Warn 'backend\api\.env is missing. Create the local database first:'
    Write-Warn '  powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\setup-database.ps1'
    exit 1
}
Set-EnvValue $apiEnv 'HOST' '0.0.0.0'
Set-EnvValue $apiEnv 'PUBLIC_API_URL' $ApiUrl
Set-EnvValue $apiEnv 'PUBLIC_TRACKING_BASE_URL' "$ApiUrl/t"
Write-Ok "HOST=0.0.0.0, PUBLIC_API_URL=$ApiUrl, PUBLIC_TRACKING_BASE_URL=$ApiUrl/t"
Write-Ok 'Secrets and the database URL were not changed.'

# ---------------------------------------------------------------------------------------------
Write-Step 'Checks'
$pg = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pg) {
    Write-Warn 'No PostgreSQL Windows service found. Install PostgreSQL (see README) first.'
} elseif ($pg.Status -ne 'Running') {
    Write-Warn "PostgreSQL service '$($pg.Name)' is $($pg.Status). Start it (as Administrator):"
    Write-Warn "  Start-Service $($pg.Name)"
} else {
    Write-Ok "PostgreSQL service '$($pg.Name)' is running"
}
$busy = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    Write-Warn 'Port 3000 is already in use (an API is probably already running).'
    Write-Warn 'Restart it so it picks up the new backend\api\.env values.'
} else {
    Write-Ok 'Port 3000 is free'
}

# ---------------------------------------------------------------------------------------------
$commands = [ordered]@{
    'API (http://localhost:3000/docs)'          = 'pnpm --filter @pickuply/api dev'
    'Dashboard (http://localhost:5173)'         = 'pnpm --filter @pickuply/admin-web dev'
    'Customer app (scan the QR with Expo Go)'   = 'pnpm --filter @pickuply/customer-mobile start:lan'
    'Staff app (scan the QR with Expo Go)'      = 'pnpm --filter @pickuply/staff-mobile start:lan'
}

Write-Step 'Start everything - one PowerShell window per command, from the repository root'
Write-Host "    cd `"$Root`""
$n = 1
foreach ($entry in $commands.GetEnumerator()) {
    Write-Host ("    {0}. {1}" -f $n, $entry.Key) -ForegroundColor White
    Write-Host ("       {0}" -f $entry.Value) -ForegroundColor Gray
    $n++
}
Write-Host ''
Write-Host '    First time only (demo data, safe to rerun): pnpm --filter @pickuply/api db:seed' -ForegroundColor Gray
Write-Host ''
Write-Host "    On the phone, open $ApiUrl/health in the browser: it must show {""status"":""ok""...}." -ForegroundColor White
Write-Host '    If it does not load: allow "Node.js" on PRIVATE networks in Windows Defender Firewall'
Write-Host '    (Windows asks the first time the API starts) and check both devices share the Wi-Fi.'
Write-Host '    Demo accounts: customer@pickuply.dev / staff@pickuply.dev, password Pickuply2026'
Write-Host '    Full checklist: docs\testing\manual-test-plan.md'

if ($Launch) {
    Write-Step 'Opening one window per app'
    foreach ($entry in $commands.GetEnumerator()) {
        $cmd = "Set-Location '$Root'; Write-Host '$($entry.Key)'; $($entry.Value)"
        Start-Process powershell -ArgumentList @('-NoExit', '-Command', $cmd) | Out-Null
        Start-Sleep -Milliseconds 400
    }
    Write-Ok 'Started. Close a window (or press Ctrl+C in it) to stop that app.'
}
