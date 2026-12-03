$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$Runner = Join-Path $Root "runner"
$VenvPython = Join-Path $Runner ".venv\Scripts\python.exe"
$Cloudflared = Join-Path $PSScriptRoot "cloudflared.exe"
$RunnerLog = Join-Path $PSScriptRoot "runner.log"
$RunnerErr = Join-Path $PSScriptRoot "runner-error.log"
$TunnelLog = Join-Path $PSScriptRoot "tunnel.log"
$TunnelErr = Join-Path $PSScriptRoot "tunnel-error.log"

if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    throw "Python 3 is required. Install Python 3.11+ and enable Add to PATH."
}
if (-not (Test-Path $VenvPython)) {
    python -m venv (Join-Path $Runner ".venv")
}
& $VenvPython -m pip install --upgrade pip
& $VenvPython -m pip install -r (Join-Path $Runner "requirements.txt")
& $VenvPython -m pip install sherlock-project

if (-not (Test-Path $Cloudflared)) {
    Write-Host "Downloading Cloudflare Tunnel..."
    Invoke-WebRequest "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile $Cloudflared
}

$existing = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if (-not $existing) {
    Start-Process -FilePath $VenvPython -ArgumentList @("-m","uvicorn","main:app","--host","127.0.0.1","--port","8000") -WorkingDirectory $Runner -RedirectStandardOutput $RunnerLog -RedirectStandardError $RunnerErr -WindowStyle Hidden
}

$ready = $false
for ($i=0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 2
    try {
        $health = Invoke-RestMethod "http://127.0.0.1:8000/health" -TimeoutSec 3
        if ($health.ok -and $health.sherlock_available) { $ready = $true; break }
    } catch {}
}
if (-not $ready) { throw "Runner did not become healthy. Check $RunnerLog." }

Start-Process -FilePath $Cloudflared -ArgumentList @("tunnel","--no-autoupdate","--url","http://127.0.0.1:8000") -WorkingDirectory $PSScriptRoot -RedirectStandardOutput $TunnelLog -RedirectStandardError $TunnelErr -WindowStyle Hidden

$publicUrl = $null
for ($i=0; $i -lt 40; $i++) {
    Start-Sleep -Seconds 2
    if (Test-Path $TunnelLog) {
        $text = (Get-Content $TunnelLog -Raw) + "`n" + (Get-Content $TunnelErr -Raw -ErrorAction SilentlyContinue)
        if ($text -match "https://[a-z0-9-]+\.trycloudflare\.com") {
            $publicUrl = $Matches[0]
            break
        }
    }
}
if (-not $publicUrl) { throw "Tunnel URL not found. Check $TunnelLog." }

Write-Host ""
Write-Host "Runner health: http://127.0.0.1:8000/health"
Write-Host "Temporary public API URL: $publicUrl"
Write-Host "Send this URL to the project maintainer so server-config.json can be updated."
Write-Host "Quick Tunnel URLs are temporary and can change after restart."
