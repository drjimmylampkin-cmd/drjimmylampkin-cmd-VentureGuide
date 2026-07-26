# VentureGuide mobile

The mobile workspace is an Expo SDK 51 / React Native 0.74 companion to the VentureGuide web platform. It is not independently production-ready merely because the source and build commands exist.

## Prerequisites and setup

- Node.js 24 and npm 11 for consistency with the repository
- Expo Go or an iOS/Android simulator
- EAS CLI for hosted preview/store builds

```bash
cd mobile
npm ci
npm start
```

Common commands:

```bash
npm run ios
npm run android
npm run web
npm run lint
npm test
```

## Current scope

- mobile-first formation flow and guidance;
- chat, funding, resources, settings, storage, notifications, and permissions;
- shared concepts and API contracts with the web platform.

Some screens exist without being exposed in the default navigation. Treat checklist, compliance, documents, and partners as conditional until a release candidate demonstrates the complete user flow. Verify native document generation rather than relying on older web-handoff descriptions.

## API and deep-link configuration

Development uses platform-specific emulator hosts from `src/shared/api.ts`. Release builds use Expo configuration. `app.json` currently names `ventureguide.com` for API, web, privacy, terms, associated-domain, and Android app-link values.

Those entries are configuration intent, not evidence that:

- the domain is controlled and serves the required files/pages;
- iOS associated domains and Android Digital Asset Links are configured;
- the production API is compatible and reachable;
- privacy and terms pages satisfy store requirements.

Use environment/profile-specific values where practical and test the generated binary, not only Expo Go.

## Release gate

Before store submission:

- [ ] EAS project/profile ownership and signing identities verified
- [ ] iOS and Android builds produced from the exact release commit
- [ ] physical-device and simulator/emulator matrix passed
- [ ] authentication, API failure, offline/retry, notification, deep-link, and file flows passed
- [ ] permissions match actual features and current platform policy
- [ ] privacy/terms/support URLs are live
- [ ] store claims match the verified mobile-native behavior
- [ ] accessibility, security/privacy, crash reporting, rollback, and staged rollout approved

Build and submit commands:

```bash
npm run build:ios
npm run build:android
npm run submit:ios
npm run submit:android
```

Do not run submit commands until the mobile gate is approved.

See [Architecture](./docs/ARCHITECTURE.md), [Platform testing](./docs/PLATFORM_TESTING.md), and [Store release](./docs/STORE_OPTIMIZATION.md).

