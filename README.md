# Net Social

Offline rotating-partners scheduler for social tennis, on Android. Free base app, no
accounts, no server, no ads; optional add-ons (starting with skill grading) are one-time
in-app purchases. Sessions live on the device and can be exported to a JSON backup.

The app is the social rotation section of the club app, extracted into a standalone product.
The rotation algorithm and session state come from that codebase unchanged.

## Run it

```bash
npm install
npm run dev        # browser
npm run check      # rotation/roster/backup assertions
npm run typecheck
npm run build
```

## Android

Requires JDK 21+ and the Android SDK (platform `android-37.0`, build-tools `37.0.0`).

```bash
npm run sync       # builds the web bundle into android/
npm run android    # assembleDebug APK
npx cap run android --target <id> --url http://<lan-ip>:5173   # live reload on device
```

Billing test notes: Play Billing only works on an install from Play (internal testing track)
with a license-tester account; a debug/adb build shows the locked UI and treats billing as
unavailable. For UI testing without Play, use the browser (`npm run dev` simulates the
purchase) or build with `VITE_DEV_UNLOCK=1 npm run build` to simulate it on device. The unlock
cache key is `net-social-unlocked` in localStorage.

Or open `android/` in Android Studio. Release build:

```bash
cd android && JAVA_HOME="$HOME/.local/jdk/jdk-21.0.13.1+2" ./gradlew bundleRelease
```

This project is Capacitor 9: minSdk 26 (Android 8), compile/target 37. Edge-to-edge is on, so
headers pad with `env(safe-area-inset-top)` — keep that when editing the header.

## What is in the box

| Piece | Where |
|---|---|
| Session state + rotation | `src/hooks/useSocialSession.tsx`, `src/lib/rotation-utils.ts` |
| Screens | `src/components/social-session/*` |
| Backup | `src/lib/backup.ts` (validate), `src/lib/export-file.ts` (share sheet) |
| Regulars chips | `src/lib/roster.ts` (derived from session history) |
| Format registry | `src/formats/index.ts` |
| Add-on entitlement | `src/lib/entitlements.ts` + `android/.../BillingPlugin.java` (Play Billing 9.2.1) |
| Assertions | `src/lib/check.ts` (`npm run check`) |

`rotation-utils` is greedy: it minimises repeat partners rather than guaranteeing none. A pair
can meet twice after a few rounds. Adding a lookahead search is the upgrade path.

## Data and privacy

Everything is stored in `localStorage` inside the app's WebView. Uninstalling deletes it -
export a backup first (Your data -> Export backup). The backup is a single JSON file
`{version, sessions, pairs, settings}` shared through the Android share sheet. Import validates
the version and refuses anything malformed.

No analytics, no crash reporting, no account, no network calls in v1. The Play build will
have Google's billing library when paid formats ship; Google handles that purchase, not us.

Privacy policy: `docs/privacy.html` (publish as-is, e.g. GitHub Pages).

## Before the first store upload

- [x] **App ID** - `io.github.hawkeye54781.netsocial` in `capacitor.config.ts` and
      `android/app/build.gradle`. Immutable after the first upload.
- [ ] **Ko-fi URL** - set `KOFI_URL` in `src/config.ts`; the Support row is hidden while empty.
- [x] **Signing key** - upload keystore at `~/.keys/net-social-upload.jks`; credentials in
      `~/.keys/net-social-keystore.properties` and `android/keystore.properties` (gitignored).
      Keep both backups - losing the key means Play App Signing reset. Release AAB:
      `android/app/build/outputs/bundle/release/app-release.aab`.
- [x] **Store listing** - `fastlane/metadata/android/en-US/` text and images are filled in
      (icon, feature graphic, four phone screenshots); re-capture screenshots if the UI changes.
- [x] **Privacy policy URL** - https://hawkeye54781.github.io/net-social/privacy.html (Pages, main /docs)
- [ ] **Pricing** - app is **free**; in-app product `skill_grading` at **€1.99** one-time
      (≈ €1.37 kept after 23% VAT and the 15% Play fee). Price is read from Play, not hardcoded.
      Add yourself as a license tester to buy it for free in testing. More formats later as
      add-ons.

## Distribution notes

- The Play build is the only channel for now (F-Droid dropped).
- Play's refund window (48h) is the only trial; there is no free tier in v1.

## Licence

Private. All rights reserved.
