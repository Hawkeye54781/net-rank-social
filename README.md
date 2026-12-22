# Social Tennis

Offline rotating-partners scheduler for social tennis, on Android. One buyer, one phone, no
accounts, no server, no ads. Sessions live on the device and can be exported to a JSON backup.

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

Requires JDK 21+ and the Android SDK.

```bash
npm run sync       # builds the web bundle into android/
npm run android    # assembleDebug APK
```

Or open `android/` in Android Studio. Release build:

```bash
cd android && ./gradlew bundleRelease   # needs a signing config, see below
```

This project is Capacitor 9: minSdk 26 (Android 8), compile/target 37.

## What is in the box

| Piece | Where |
|---|---|
| Session state + rotation | `src/hooks/useSocialSession.tsx`, `src/lib/rotation-utils.ts` |
| Screens | `src/components/social-session/*` |
| Backup | `src/lib/backup.ts` (validate), `src/lib/export-file.ts` (share sheet) |
| Regulars chips | `src/lib/roster.ts` (derived from session history) |
| Format/entitlement seam | `src/formats/index.ts` |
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

- [ ] **App ID** - currently `io.github.hawkeye54781.socialtennis` in `capacitor.config.ts`.
      It is immutable after the first upload; change it now if you want a different one.
- [ ] **Ko-fi URL** - set `KOFI_URL` in `src/config.ts`; the Support row is hidden while empty.
- [ ] **Signing key** - create a keystore and a `keystore.properties`, then wire
      `signingConfigs` in `android/app/build.gradle`. Never commit either.
- [ ] **Store listing** - `fastlane/metadata/android/en-US/` text and images are filled in
      (icon, feature graphic, three phone screenshots); re-capture screenshots if the UI changes.
- [ ] **Privacy policy URL** - publish `docs/privacy.html`.
- [ ] **Pricing** - paid upfront, set in Play Console (planned €2.99, regional ladder for
      low-income markets). Add-on formats are a later console-side SKU; do not hardcode prices
      in the app.

## Distribution notes

- **Play and F-Droid builds are signed by different keys.** F-Droid re-signs from source, so an
  F-Droid install cannot update over a Play install. Pick a channel and say so in the listing.
- The F-Droid build is the same source, free and full. It has no billing code.
- Play's refund window (48h) is the only trial; there is no free tier in v1.

## Licence

Private. All rights reserved.
