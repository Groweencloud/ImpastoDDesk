# ImpastoDesk Stampante (Android)

Companion Android wrapper for the ImpastoDesk web app. Keep this app open on the Android tablet and sign in as Admin.

The WebView exposes a narrow JavaScript bridge named `ImpastoPrinter`. The ImpastoDesk page calls `ImpastoPrinter.print(base64)` for kitchen tickets. The native app forwards the payload to RawBT using its Android intent scheme.

Requirements:
- Android tablet with Android 6.0 or later
- RawBT installed and already configured to the network printer
- Internet connection
- Keep this app open in the foreground for realtime ticket reception

Build:
- Open this directory in Android Studio, or run `gradle assembleDebug` with Android SDK installed.
- APK output: `app/build/outputs/apk/debug/app-debug.apk`

The APK is built by the GitHub Actions workflow `Build ImpastoDesk Android printer app`.
