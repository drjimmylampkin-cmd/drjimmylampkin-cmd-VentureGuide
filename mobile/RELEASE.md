# Mobile Release Playbook

This is the step-by-step for shipping VentureGuide Mobile to the App
Store and Google Play. The app is architecturally ready — what remains
is one-time account setup and the actual store submission, which only
the owner of the Apple / Google developer accounts can do.

## Pre-flight (one-time, ~half a day)

### Apple side

1. Enroll in the [Apple Developer Program](https://developer.apple.com/programs/)
   ($99/yr). Use the same email you'll set as `APPLE_ID` in EAS secrets.
2. In [App Store Connect](https://appstoreconnect.apple.com/), create
   the app:
   - Bundle identifier: `com.ventureguide.app` (matches `mobile/app.json`)
   - Primary language: English
   - Category: Business / Productivity
3. Capture the ASC App ID (a 10-digit number in the URL of your app's
   App Store Connect page).
4. Capture the Team ID from the [Membership page](https://developer.apple.com/account/#/membership).
5. Set EAS secrets locally:
   ```bash
   cd mobile
   eas secret:create --scope project --name APPLE_ID --value you@example.com
   eas secret:create --scope project --name ASC_APP_ID --value 1234567890
   eas secret:create --scope project --name APPLE_TEAM_ID --value ABCDE12345
   ```

### Google side

1. Create a [Google Play Console](https://play.google.com/console)
   developer account ($25 one-time).
2. Create the app:
   - Package name: `com.ventureguide.app`
   - Default language: English (US)
3. Create a service account with the **Service Account User** + **Service
   Account Token Creator** roles, grant it access to the app in Play
   Console (Users & permissions → Add new user with **Release manager**),
   download the JSON key, and save it as
   `mobile/google-service-account.json`. Add it to `.gitignore`
   (already covered by the repo's existing `.env` rule, but verify the
   file path is ignored locally).
4. Verify the key by running `eas submit -p android --profile preview`
   in a dry run.

### Privacy + store assets

Both stores require these. The repo already references
`https://ventureguide.com/privacy` in `mobile/app.json`, so confirm
that URL serves the existing `/privacy` page in production.

Screenshots needed (1-2 hours):

- iPhone 6.7" (e.g. 1290 × 2796): 3-5 screens
- iPhone 5.5" (1242 × 2208): 3-5 screens
- iPad Pro 12.9" (2048 × 2732): 3 screens (since app `supportsTablet: true`)
- Android phone (1080 × 1920): 3-5 screens
- Android 7" + 10" tablet: optional but recommended

Generate with Expo's screenshot tool or the actual simulator/device.

## Building

```bash
cd mobile

# First build of a new EAS project — requires running this once.
eas init

# Production build for both platforms.
eas build --profile production --platform all
```

Builds are non-interactive and run on EAS' build cloud. They take
15–30 minutes; you'll get a link to the binary when done.

## Submitting

```bash
# iOS (App Store)
eas submit --profile production --platform ios

# Android (Play Console)
eas submit --profile production --platform android
```

iOS submissions go to App Store Connect for review (1–3 business
days). Android submissions go to a **draft** release in Play Console;
you have to click "Submit for review" in the console to actually push
it out. We do this deliberately so the first release isn't
auto-published if anything is mis-configured.

## Post-submission

- Apple TestFlight: invitees can test before the public release.
- Play Internal Testing: tester emails set in Play Console get the build immediately.

## Updates after launch

`mobile/app.json` runtimeVersion is pinned to `appVersion`, which
means OTA updates only flow within the same major.minor.patch — bump
the version number when you change native modules; otherwise
`eas update --channel production` ships JS-only changes without a
store submission. See https://docs.expo.dev/eas-update/.

## Known shape of this repo

- `metro.config.js` watches the workspace root so `@ventureguide/shared-ui`
  hot-reloads.
- `react`/`react-native` versions are pinned in `package.json`; do not
  upgrade them without testing the shared-ui consumers.
- `app.json` `extra` values are read by `mobile/src/shared/api.ts` and
  override-able via `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_WEB_URL` at
  build time (see `eas.json`).

## What is NOT in this repo

- Apple certificates / provisioning profiles (managed by EAS)
- Google service account JSON (you provide it; .gitignored)
- Marketing copy + screenshots (your design / marketing team)
