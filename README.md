# TeoStudio OSINT — Android + Shared Sherlock Runner

The Android APK is a WebView client. Sherlock runs on a shared FastAPI Runner hosted on a Windows VPS or Linux server.

## Android app

The app no longer asks users to type a Runner URL. It reads `server-config.json` from this repository and checks the configured API health endpoint automatically.

## Shared Runner on Windows VPS

See [Windows VPS deployment guide](server/README.md). For an initial test, run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\server\windows\start-quick-tunnel.ps1
```

After the script prints the temporary HTTPS URL, update `server-config.json` with that URL. For production, use a stable named Cloudflare Tunnel hostname.

## Docker on Linux

```bash
docker compose up --build -d
```

The Runner binds to localhost port 8000 so it is not exposed directly. Put Cloudflare Tunnel in front of it.

## Build APK

Push to `main` or run **Actions → Build Android APK**. Download the `TeoStudio-OSINT-debug-apk` artifact.

## Security and limitations

- Basic in-memory limit: 4 searches per client IP per 15 minutes; one active search at a time.
- Expose the API only through Cloudflare Tunnel. Do not publish port 8000 directly.
- Quick Tunnels are temporary; use a named tunnel and a hostname for a persistent service.
- The server is shared, so availability depends on the VPS being online.
- Sherlock results are heuristic leads, not proof that accounts belong to the same person.
