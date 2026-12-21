# Android

The Android app is generated with Capacitor from the same web codebase.

```bash
npm install
npm run build
npx cap add android   # first time only
npx cap sync android
npx cap open android  # opens Android Studio
```

- Debug APK: `cd android && ./gradlew assembleDebug`
- Release AAB (Play Store): create your own keystore, keep it OUT of git,
  configure signing in `android/app/build.gradle`, then
  `./gradlew bundleRelease`.
- Or use the **Android APK** GitHub Actions workflow (Actions tab ->
  Run workflow) and download the APK artifact. No PC setup needed.
- App id: `com.lolin.peeadventure`. Icon/splash sources are in
  `../public/icons/`; regenerate native sizes with
  `npx @capacitor/assets generate` if you change the icon.
- The game is fully offline after install; progress is saved on-device.
