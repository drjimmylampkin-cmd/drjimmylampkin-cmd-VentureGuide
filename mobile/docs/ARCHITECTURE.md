# VentureGuide Mobile Architecture

## Overview

`mobile/` is an Expo-managed React Native workspace that complements the main VentureGuide web app. It focuses on a mobile-first entrepreneur experience while reusing shared data, API helpers, and business concepts from the broader monorepo.

## Technology Stack

- **Framework:** React Native with Expo SDK 51
- **Language:** TypeScript
- **Navigation:** React Navigation (`@react-navigation/native`, bottom tabs, native stack)
- **Server State:** TanStack React Query
- **Persistence:** AsyncStorage via `StorageService`
- **Platform Services:** Expo notifications, permissions, and file handling helpers

## App Startup Flow

`App.tsx` is the runtime entry point and currently does four main things:

1. Creates the shared React Query client
2. Initializes mobile monitoring with `initializeMobileMonitoring()`
3. Starts notifications through `NotificationService.initialize()`
4. Uses `StorageService` to decide whether to show the animated splash screen before rendering navigation

## Current Project Structure

```text
mobile/
├── App.tsx
├── app.json
├── package.json
├── src/
│   ├── navigation/
│   │   └── RootNavigator.tsx
│   ├── platform/
│   │   ├── fileAccess.ts
│   │   ├── notifications.ts
│   │   ├── permissions.ts
│   │   └── storage.ts
│   ├── screens/
│   │   ├── HomeScreen.tsx
│   │   ├── FormationScreen.tsx
│   │   ├── ResourcesScreen.tsx
│   │   ├── FundingScreen.tsx
│   │   ├── SettingsScreen.tsx
│   │   ├── ChatScreen.tsx
│   │   ├── ChecklistScreen.tsx
│   │   ├── ComplianceScreen.tsx
│   │   ├── DocumentsScreen.tsx
│   │   ├── PartnersScreen.tsx
│   │   ├── CompetitorDetailScreen.tsx
│   │   └── StepDetailScreen.tsx
│   └── shared/
│       ├── api.ts
│       ├── data.ts
│       ├── monitoring.ts
│       └── types.ts
└── docs/
    ├── ARCHITECTURE.md
    ├── PLATFORM_TESTING.md
    └── STORE_OPTIMIZATION.md
```

## Navigation Model

`src/navigation/RootNavigator.tsx` currently exposes:

### Bottom Tabs

- `Home`
- `Formation`
- `Resources`
- `Funding`
- `Settings`

### Stack Screens

- `Chat`
- `CompetitorDetail`
- `StepDetail`

Additional screens such as checklist, compliance, documents, and partners already exist in `src/screens/` and can be wired into navigation as the mobile experience expands.

## Current Implementation Gaps

- `ChecklistScreen`, `ComplianceScreen`, `DocumentsScreen`, and `PartnersScreen` are present in the codebase but are not yet exposed in the default navigation structure.
- `DocumentsScreen` currently acts as a web handoff rather than a full native document-generation experience.
- `SettingsScreen` persists a `darkMode` preference, but the visible toggle remains disabled until app-wide theming support is fully implemented.
- Production mobile readiness still depends on replacing placeholder EAS and API configuration values in `app.json` and `src/shared/api.ts`.

## Shared vs Platform-Specific Code

### `src/shared/`

| File            | Purpose                                                 |
| --------------- | ------------------------------------------------------- |
| `api.ts`        | Platform-aware API client and streaming request helpers |
| `data.ts`       | Shared business reference data                          |
| `monitoring.ts` | Mobile monitoring bootstrap helpers                     |
| `types.ts`      | Shared TypeScript models                                |

### `src/platform/`

| File               | Purpose                                          |
| ------------------ | ------------------------------------------------ |
| `storage.ts`       | AsyncStorage wrapper for lightweight persistence |
| `notifications.ts` | Expo notification setup and handling             |
| `permissions.ts`   | Device permission utilities                      |
| `fileAccess.ts`    | File-system and sharing helpers                  |

## State Management Patterns

- **React Query** handles server data caching and retries
- **Local component state** handles form input, screen UI, and chat interaction state
- **AsyncStorage** is used for lightweight persistence such as splash-screen status and mobile preferences

## Networking

The mobile app resolves its API base URL in `src/shared/api.ts`:

- **iOS simulator:** `http://localhost:5000`
- **Android emulator:** `http://10.0.2.2:5000`
- **Production:** `Constants.expoConfig?.extra?.apiUrl` with a placeholder fallback URL

This means local mobile development assumes the root VentureGuide server is already running on port `5000`.

## Platform Notes

- `app.json` defines the iOS bundle ID and Android package as `com.ventureguide.app`
- Camera, photo library, and location permission messages are configured in Expo app metadata
- Notification appearance is configured through the `expo-notifications` plugin
- The app currently uses the Expo managed workflow rather than checked-in native `ios/` or `android/` projects

## Release Path

Use EAS for preview and production builds:

```bash
cd mobile
npm run build:ios
npm run build:android
```

See [PLATFORM_TESTING.md](./PLATFORM_TESTING.md) for validation steps and [STORE_OPTIMIZATION.md](./STORE_OPTIMIZATION.md) for release guidance.
