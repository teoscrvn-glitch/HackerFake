# Test checklist

1. GitHub Actions completes `assembleDebug` and uploads `app-debug.apk`.
2. Install the APK on Android 6.0+ and launch it.
3. Confirm username validation rejects spaces and unsupported characters.
4. Start the Runner and confirm `/health` returns `ok: true` and `sherlock_available: true`.
5. Enter the Runner URL in the app and save it.
6. Run a test username that you own or are authorized to check.
7. Confirm result count, profile URLs, per-URL copy, copy-all, and Vietnamese report copy.
8. Test Runner unavailable and timeout error messages.

A successful APK build alone does not prove Runner connectivity or Sherlock result correctness.
