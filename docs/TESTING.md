# Testing report

Automated (`npm test`, Node test runner, also in CI):
- Physics determinism (same input -> same result)
- Power/wind/obstacle behaviour
- Exactly 100 levels in 5 worlds x 20
- **All 100 levels solvable** (angle/power solver finds a hitting shot)
- Tutorials on levels 1-10; wind from world 2; moving obstacles from
  world 3; moving targets from world 4; daily challenge validity

Manual checks performed before release:
- Game loads, splash -> main menu; Play -> world/level select
- Aim sliders + drag aim update the trajectory preview
- SHOOT fires the stream; target hit fills the meter; victory stars,
  coins/XP, next-level unlock; 3 misses -> game over -> retry
- Pause/resume/restart, hint solver, shop equip/buy, achievements,
  settings (sound/music/quality), reset progress
- Responsive layout (desktop + mobile widths), touch + mouse

Known limits:
- Native Android APK is built by GitHub Actions (debug signing);
  a Play Store AAB needs the owner's keystore + Play Console account.
- iOS cannot be signed/published without a Mac + Apple Developer
  account; compile-check workflow + PWA are provided instead.
