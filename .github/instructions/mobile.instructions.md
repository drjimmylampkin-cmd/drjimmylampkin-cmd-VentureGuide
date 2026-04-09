---
description: "Use when editing the Expo / React Native app in mobile. Covers mobile-specific commands, platform structure, and shared-code boundaries."
name: "Mobile Guidelines"
applyTo: "mobile/**"
---
# Mobile Guidelines

- Treat `mobile/` as a separate Expo workspace: use `cd mobile && npm install`, then `npm start`, `npm test`, or `npm run lint` for mobile work.
- Follow the architecture notes in `mobile/docs/ARCHITECTURE.md`, the test guidance in `mobile/docs/PLATFORM_TESTING.md`, and release guidance in `mobile/docs/STORE_OPTIMIZATION.md`.
- Prefer shared business logic and types in `mobile/src/shared/`; keep platform-specific code in `mobile/src/platform/`.
- Do not mix Expo-specific implementation details into the web or server build path unless the change is intentionally cross-platform.
- Keep API contracts aligned with the backend and shared types rather than duplicating shapes locally.
- When changing runtime configuration, check `mobile/app.json` and platform-specific implications for iOS and Android.
