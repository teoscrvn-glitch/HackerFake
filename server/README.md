# Windows VPS — Sherlock Runner

This deploys the shared FastAPI + Sherlock service on a Windows VPS and exposes it through a Cloudflare Quick Tunnel for initial testing.

## Requirements

- Windows Server x64
- Python 3.11 or newer on PATH
- Outbound internet access
- A VPS that remains powered on while users search

## Start

Open PowerShell in the repository folder and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\server\windows\start-quick-tunnel.ps1
```

The script creates a Python virtual environment, installs the Runner and Sherlock, binds the API to `127.0.0.1:8000`, downloads `cloudflared.exe`, and starts a temporary Quick Tunnel. It prints a `https://....trycloudflare.com` address when ready.

Send that URL to the project maintainer to update the public `server-config.json`. The Android app reads this config automatically; users do not enter an API URL.

## Important

- Quick Tunnel URLs are temporary and change when the tunnel is recreated. This is only for testing.
- For a stable public service, configure a named Cloudflare Tunnel with a hostname on a domain managed in Cloudflare, then set that hostname in `server-config.json`.
- Keep the Runner bound to localhost. Do not expose port 8000 directly to the Internet.
- The API limits each client IP to 4 searches per 15 minutes and runs one Sherlock search at a time. This is a basic abuse guard, not a substitute for stronger authentication or monitoring.
- Keep the VPS updated and monitor `server\windows\runner.log` and `tunnel.log`.
- Sherlock results are heuristic matches, not proof of account ownership. Use only for lawful public-information research.
