# 💦 PEE ADVENTURE — AIM • SPLASH • COMPLETE!

A **family-friendly 2D cartoon physics puzzle game** for Web, Android and iOS.
Our fully-clothed cartoon hero aims his cartoon water hose, you choose the
**angle** and **power**, and the stylized cartoon water stream must splash
the target — a toilet, bucket, flower, balloon or star — and fill the meter!

![icon](public/icons/icon-192.png)

## 🎮 Play

- **Web (live):** https://lolin-cmd.github.io/pee-adventure/
- **Android:** run the *Android APK* workflow in the Actions tab and
  download the APK, or build locally (see `android/README.md`).
- **iOS:** needs a Mac + Xcode + Apple Developer account to sign/publish
  (see `ios/README.md`). On iPhone/iPad today: open the web version in
  Safari → Share → **Add to Home Screen** (installable PWA, works offline).

## ✨ Features

- **100 levels, 5 worlds** — Funny Backyard, Candy Kingdom, Crazy Jungle,
  Space Toilet, Crazy Dimension (20 levels each, every level verified
  solvable by automated tests)
- **Real deterministic physics** — projectile motion, gravity, air drag,
  wind, obstacles, moving obstacles and moving targets; the dotted
  trajectory preview matches the real shot
- **Controls** — just drag to aim (touch/mouse) and release to shoot;
  no separate buttons. Pause/restart/fullscreen in the corners
- **Progression** — 3-star ratings, coins, XP/levels, character skin shop,
  achievements, daily challenge, level/world select with locks
- **Sound** — synthesized music + effects (Web Audio, no audio files),
  separate sound/music toggles
- **Offline + PWA** — service worker caches the game; progress, coins and
  unlocks save on-device (localStorage)
- **Performance** — Low/Medium/High graphics modes, pooled particles,
  hand-drawn 2D cartoon shapes (no image/model downloads), runs on low-end phones
- **Family-friendly** — no nudity or inappropriate content; just cartoon
  water, splashes and comedy. All levels are free; no ads, no fake IDs,
  no paid APIs.

## 🛠 Tech stack

Canvas 2D cartoon rendering (no 3D, no game-engine dependency) • vanilla JavaScript ES modules • Vite (dev/build) •
Capacitor (Android/iOS) • Web Audio API • Service Worker PWA •
Node test runner • GitHub Actions (CI, Pages, Android, iOS)

The same codebase runs everywhere. The web version needs no build step
and no CDN (pure static files, fully offline after first load);
Vite/Capacitor produce the native apps.

## 🚀 Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # physics + all-100-levels-solvable tests
npm run build      # dist/ for Capacitor / static hosting
```

Or simply open `index.html` through any static server.

## 📁 Project structure

```
pee-adventure/
├── index.html              # all screens + HUD
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # offline service worker
├── public/icons/           # app icons (svg + 192/512 png)
├── src/
│   ├── main.js             # Canvas 2D cartoon scene, hero, UI, game flow
│   ├── physics.js          # deterministic projectile physics + solver
│   ├── levels.js           # 100 levels / 5 worlds (structured data)
│   ├── audio.js            # synthesized music & SFX
│   ├── storage.js          # save system, skins, achievements
│   └── style.css
├── tests/                  # node --test (physics, solvability)
├── android/  ios/          # Capacitor platform guides
├── docs/                   # build & testing guides
└── .github/workflows/      # CI, GitHub Pages, Android APK, iOS check
```

## 🔐 Security

No passwords, API keys, tokens or personal data in this repo.
`.env` is git-ignored (see `.env.example`); signing keys belong in
GitHub Actions secrets, never in code.

## 📄 License

MIT — see [LICENSE](LICENSE). Made by **Lolin Chakma**.
