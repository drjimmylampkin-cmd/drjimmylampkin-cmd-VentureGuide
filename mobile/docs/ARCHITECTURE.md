# VentureGuide mobile architecture

## Runtime

`mobile/` is an Expo-managed React Native application using:

- Expo SDK 51
- React Native 0.74
- React 18
- TypeScript
- React Navigation
- TanStack React Query
- AsyncStorage
- Expo notifications, file, image, location, linking, sharing, and update modules

The root monorepo also contains React Native dependencies for web/shared tooling; the versions in `mobile/package.json` define the mobile application runtime.

## Startup and navigation

`App.tsx` creates the query client, initializes monitoring and notifications, loads lightweight persisted state, and renders the root navigator.

The default tabs are Home, Formation, Resources, Funding, and Settings. Additional screen components exist, but code presence does not prove they are reachable or complete. Verify the release candidate navigation graph on both platforms.

## State and storage

- React Query owns remote/server cache.
- Component state owns transient UI and form state.
- AsyncStorage owns lightweight preferences and startup markers.
- Sensitive durable account/session state belongs to the server. Do not add tokens, MFA secrets, payment data, or generated legal documents to AsyncStorage without a separate threat review.

## Networking

`src/shared/api.ts` resolves development hosts for the iOS simulator and Android emulator and uses Expo configuration for release builds. A public hostname in `app.json` is not proof of ownership, TLS, API compatibility, privacy pages, or deep-link association.

Every network response must preserve product provenance:

- manual review versus submitted formation;
- informational compliance/license guidance;
- disabled/degraded/live AI;
- heuristic shadow versus governed ML;
- free/Pro authorization from the server.

The client must not convert a queued, fallback, or manual-review result into a success claim.

## Platform configuration

`app.json` defines:

- bundle/package identifier `com.ventureguide.app`;
- camera, photo, location, notification, and biometric-related metadata/permissions;
- `ventureguide` custom URL scheme;
- HTTPS app-link/associated-domain intent;
- API, web, privacy, and terms URLs.

Before release, remove permissions not required by the shipping binary and verify current iOS/Android policy. Deep links require corresponding server-hosted association files.

## Release boundary

Mobile has a separate release decision from the web platform. Required evidence includes:

- exact-commit EAS build artifacts and signing identity;
- device/simulator matrix;
- authentication and API compatibility;
- offline/error/retry behavior;
- notification/deep-link/file/permission tests;
- accessibility and privacy review;
- live support/privacy/terms URLs;
- staged rollout and rollback plan.

See [Platform testing](./PLATFORM_TESTING.md) and [Store release](./STORE_OPTIMIZATION.md).

