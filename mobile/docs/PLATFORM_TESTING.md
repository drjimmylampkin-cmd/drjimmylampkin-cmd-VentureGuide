# VentureGuide Mobile Testing Guide

This repo uses an **Expo managed** mobile app, so the practical testing workflow is a mix of lightweight automated checks and manual smoke testing on iOS and Android.

## Current Testing Reality in This Repo

Today, the mobile workspace includes:

- `npm run lint` for ESLint checks
- `npm test` for Jest-based automated tests
- Expo simulator/device testing through `npm start`, `npm run ios`, and `npm run android`

There is **no committed Detox/Appium/native test harness** in this workspace yet, so this guide focuses on the checks the repo can run today.

## Recommended Local Test Flow

### 1) Start the backend

From the repo root:

```bash
npm run dev
```

### 2) Start the mobile app

From `mobile/`:

```bash
npm start
```

Then open the app in:

- the iOS simulator
- the Android emulator
- or Expo Go on a physical device

### 3) Run automated checks

```bash
cd mobile
npm run lint
npm test
```

## Core Smoke Test Checklist

Run this checklist before shipping meaningful mobile changes:

```text
□ App launches without crashing
□ Splash screen shows once and then transitions cleanly
□ Bottom-tab navigation works (Home, Formation, Resources, Funding, Settings)
□ Chat screen opens and returns streaming content correctly
□ Funding/resources screens render and external links open
□ Formation flow navigation works from step to step
□ Stored values persist correctly through app restarts where expected
□ Notification initialization does not block startup
□ API errors surface clearly instead of failing silently
```

## Current Gap-Specific Checks

```text
□ Confirm the currently hidden checklist/compliance/documents/partners screens are either intentionally not exposed or fully wired before release
□ Verify the documents flow clearly hands users off to the web app if native generation is still unavailable
□ Verify the dark-mode toggle remains disabled unless full theming support is actually shipped
□ Replace placeholder `expo.extra.apiUrl` and EAS project identifiers before preview or production builds
```

## iOS-Specific Checks

```text
□ Verify `http://localhost:5000` connectivity from the iOS simulator
□ Check safe-area spacing on smaller and larger iPhones
□ Confirm permission prompts use the app.json Info.plist copy
□ Test dark mode and keyboard behavior on form-heavy screens
□ Verify external links and file-sharing flows behave correctly
```

## Android-Specific Checks

```text
□ Verify `http://10.0.2.2:5000` connectivity from the Android emulator
□ Confirm back-button behavior on tab and stack screens
□ Test runtime permission flows for camera/location/file access
□ Check layout on multiple screen sizes and font scales
□ Validate notification behavior and background/resume flow
```

## What to Test When Editing Specific Areas

| Area changed                       | Minimum validation                                                 |
| ---------------------------------- | ------------------------------------------------------------------ |
| `src/shared/api.ts`                | Confirm both iOS and Android can reach the backend                 |
| `src/platform/notifications.ts`    | Launch test + notification permission flow                         |
| `src/platform/storage.ts`          | Restart app and confirm persisted values still load                |
| `src/navigation/RootNavigator.tsx` | Tab switching + stack navigation on both platforms                 |
| Any screen in `src/screens/`       | Manual smoke test of the affected screen plus one neighboring flow |

## Pre-Release Checklist

Before building a store candidate, also verify:

1. The root API is reachable from a device or preview environment
2. `expo.extra.apiUrl` points at the correct production backend
3. App icons, splash assets, and notification icon files exist and render correctly
4. Permission copy in `app.json` still matches actual app behavior
5. `npm run build:ios` and/or `npm run build:android` complete successfully in your release environment

## Future Automation

If the mobile app grows more complex, a good next step is adding a real E2E suite (for example Detox) plus preview-build smoke tests in CI. Until then, the combination of Jest, linting, and manual simulator/device passes is the supported workflow.
