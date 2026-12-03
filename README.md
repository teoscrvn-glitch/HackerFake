# TeoStudio OSINT — Android local Sherlock

TeoStudio OSINT packages Sherlock 0.16.2 inside the Android APK using Chaquopy. Searches execute locally on the user's Android device.

## Runtime architecture

- Android WebView provides the interface.
- Chaquopy embeds Python 3.11 in the APK.
- Sherlock 0.16.2 is fetched at build time from its upstream release tag and packaged into the APK.
- The app calls Sherlock directly through the embedded Python runtime.
- No VPS, FastAPI Runner, API URL, Docker, or Cloudflare Tunnel is required.

An internet connection is still required because Sherlock checks public websites and retrieves its site metadata/exclusions.

## Build

Push to `main` or run **Actions → Build Android APK**. Download the `TeoStudio-OSINT-debug-apk` artifact.

## Device compatibility

Chaquopy 16.1 requires Android API 24 or later. Python 3.11 is used to retain support for both 64-bit and 32-bit ARM Android ABIs. The APK build will verify whether every pinned Python dependency has a compatible Android wheel.

## Limitations

- Search time depends on device performance, network conditions, and website response times.
- Some websites may block automated requests or return false positives.
- A found username is only a lead and does not prove identity or account ownership.
