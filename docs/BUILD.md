# Build guide

## Web
No build needed: serve the repo root statically, or use GitHub Pages
(the `pages.yml` workflow deploys on every push to `main`).
Optional Vite build: `npm install && npm run build` -> `dist/`.

## Android (APK/AAB)
Easiest: GitHub -> Actions -> "Android APK (debug)" -> Run workflow ->
download the `pee-adventure-debug-apk` artifact and install it
(allow "install from unknown sources" on the phone).
Local: see `android/README.md`. Play Store needs a signed AAB with your
own keystore (never commit it) and a Play Console account.

## iOS
See `ios/README.md`. A Mac with Xcode and an Apple Developer account
(US$99/year) are required for a signed/App Store build; the `ios.yml`
workflow only compile-checks on a macOS runner. PWA "Add to Home
Screen" works on iPhone/iPad today.

## Monetization (future, optional)
The game is free with all levels unlocked by playing. If ads/IAP are
added later, use real AdMob/Play/App Store IDs via platform secrets and
follow each store's policy. There are deliberately no fake ad IDs.
