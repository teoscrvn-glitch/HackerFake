# TeoStudio OSINT — Android MVP

This repository builds an Android WebView APK and contains a separate FastAPI runner that executes Sherlock.

## Build APK

Push to `main` or run **Actions → Build Android APK → Run workflow**. Download `TeoStudio-OSINT-debug-apk` from the workflow run's Artifacts section. This is a debug APK for testing, not a signed Play Store release.

## Run Sherlock Runner

Use a Linux VPS or another machine with Docker:

```bash
docker compose up --build -d
```

Check `http://SERVER:8000/health`. In the Android app, enter the Runner base URL. For a phone and PC on the same Wi-Fi, use the PC's LAN IP, e.g. `http://192.168.1.20:8000`. For a VPS, use its HTTPS URL. `localhost` on Android means the phone itself.

## Important limitations and security

- The APK is a WebView client; Python/Sherlock runs on the separate Runner, not inside the APK.
- Do not expose the sample Runner publicly as-is: it has no authentication, rate limiting, or durable job queue. Restrict it to a private network or add authentication and rate limits before internet exposure.
- CORS `*` is for initial testing only. Set `CORS_ORIGINS` to the exact trusted origin(s) for a hosted frontend.
- Android cleartext HTTP is enabled for LAN testing. Use HTTPS for public deployment and disable cleartext traffic for a release build.
- Sherlock matches are heuristic leads, not proof that profiles belong to the same person. Verify each result manually and use only for lawful public-information research.
