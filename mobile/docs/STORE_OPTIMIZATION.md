# VentureGuide Mobile Store Optimization & Release Guide

This document turns the general App Store / Google Play advice into a **repo-specific guide** for the VentureGuide mobile app.

## Current App Metadata in This Repo

From `mobile/app.json`:

- **App name:** `VentureGuide`
- **Slug:** `ventureguide`
- **iOS bundle ID:** `com.ventureguide.app`
- **Android package:** `com.ventureguide.app`
- **Primary brand color:** `#1e3a5f`
- **Tablet support:** enabled on iOS

## Release Commands

From `mobile/package.json`:

```bash
cd mobile
eas login
npm run build:ios
npm run build:android
npm run submit:ios
npm run submit:android
```

Use EAS preview/internal builds before promoting anything to public store release.

## Core Positioning

The app should be positioned as a **mobile-first business launch companion** for entrepreneurs who want quick, practical guidance.

### Key Value Props to Highlight

1. Start a business with a guided mobile flow
2. Get AI help while naming and planning the company
3. Access funding, resources, and business setup guidance in one place
4. Continue your VentureGuide journey across web and mobile

## Store Listing Recommendations

### Suggested App Title

- **iOS:** `VentureGuide - Start a Business`
- **Android:** `VentureGuide - Start a Business`

### Suggested Subtitle / Short Description

- **iOS subtitle:** `Launch your business with step-by-step guidance`
- **Android short description:** `Business setup guidance, AI help, funding tools, and startup resources.`

### Messaging Notes

Keep the copy aligned with the current product:

- The **web app** offers the fuller 10-step experience
- The **mobile app** is the streamlined companion flow
- Avoid overstating legal or financial guarantees
- Keep language simple, supportive, and founder-friendly

### Current Product Caveats

Do not market the following as fully shipped mobile-native features unless they have been verified in the release candidate:

- Full in-app document generation (the current mobile documents flow is still a web handoff)
- Fully surfaced checklist/compliance/documents/partners navigation in the mobile app
- Mobile dark mode as a finished setting
- Pro upgrade or billing flows unless Stripe checkout and portal actions have been verified end-to-end in the target environment

## Recommended Screenshot Story

Use the first five screenshots to tell a clear story:

1. **Hero screen** — introduce the app and business launch value
2. **Formation flow** — show the guided step-by-step experience
3. **AI chat** — demonstrate instant entrepreneur support
4. **Funding/resources** — show useful business tools beyond formation
5. **Progress/helpful screens** — highlight the app as an ongoing companion

## Asset Checklist

Before submission, confirm these assets are present and current:

- `assets/icon.png`
- `assets/adaptive-icon.png`
- `assets/favicon.png`
- `assets/splash.png`
- `assets/notification-icon.png`

Make sure screenshots and store art use the same visual identity as the app (`#1e3a5f` and current VentureGuide branding).

## App Store / Play Store Checklist

### iOS

- Fill out privacy disclosures in App Store Connect
- Confirm permission copy matches `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, and `NSLocationWhenInUseUsageDescription`
- Choose **Business** as the primary category
- Add support and privacy policy URLs that match the live product

### Android

- Complete the Data safety form in Google Play Console
- Confirm declared permissions still match actual app behavior
- Upload a feature graphic and phone screenshots
- Use internal/closed testing tracks before production rollout

## VentureGuide-Specific Release Readiness

Before publishing, verify all of the following:

```text
□ `expo.extra.apiUrl` points at the real production API
□ EAS project identifiers are set correctly
□ Store screenshots match the current UI
□ Privacy policy and terms URLs are live
□ The app still matches the features advertised on the listing
□ Pricing language stays consistent with the current free + Pro model
```

## ASO Tips

- Prioritize keywords like `start a business`, `LLC`, `business formation`, `startup guide`, and `small business`
- Keep the first screenshot and short description benefit-led
- Refresh screenshots and release notes as the mobile experience expands
- Encourage reviews only after users complete a meaningful success step

## Recommended Update Cadence

- **Bug fixes:** as needed
- **Feature releases:** every 2-6 weeks
- **Store listing refresh:** monthly or when major screens change
- **Metadata review:** before every significant product launch
