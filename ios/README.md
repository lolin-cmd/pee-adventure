# iOS

The iOS app is generated with Capacitor from the same web codebase.

```bash
npm install
npm run build
npx cap add ios       # first time only
npx cap sync ios
npx cap open ios      # opens Xcode (Mac required)
```

Important, honestly:

- Building/running on a real iPhone or publishing to the App Store
  **requires a Mac with Xcode** and an **Apple Developer account**
  (US$99/year) for signing. This cannot be done from Windows/Linux alone.
- The **iOS build** GitHub Actions workflow (macOS runner) compiles the
  project without signing as a correctness check.
- App id: `com.lolin.peeadventure`. Icon/splash sources are in
  `../public/icons/`.
- Until then, iPhone/iPad players can play the web version and use
  Safari "Add to Home Screen" (PWA) for an app-like install.
