# VentureGuide Mobile

Expo-based companion app for the VentureGuide platform. It reuses shared business data and API helpers while providing a streamlined mobile-first experience for entrepreneurs.

## Quick Start

### Prerequisites

- Node.js 18+
- `npm`
- Expo Go or a simulator/emulator
- Xcode (for iOS simulator/native builds on macOS) or Android Studio (for Android)
- EAS CLI for production builds: `npm install -g eas-cli`

### Install

```bash
cd mobile
npm install
```

### Daily Development

```bash
npm start
npm run ios
npm run android
npm run web
```

### Quality Checks

```bash
npm run lint
npm test
```

### Production Builds

```bash
eas login
npm run build:ios
npm run build:android
npm run submit:ios
npm run submit:android
```

## What the App Covers

- Adapted **8-step mobile formation flow** linked to the full **10-step web experience**
- AI chat assistant and entrepreneur guidance
- Funding, resources, and competitor comparison screens
- Local persistence through AsyncStorage
- Notification and device-permission support through Expo services

## Current Limitations

- The default mobile navigation currently exposes `Home`, `Formation`, `Resources`, `Funding`, and `Settings`; other screens such as checklist, compliance, documents, and partners exist in code but are not yet wired into the main navigation flow.
- The mobile documents screen currently sends users to the full web app for the best experience instead of performing full native document generation.
- The dark-mode toggle shown in mobile settings is intentionally disabled until full mobile theming support is completed.
- Production Expo configuration still needs real `projectId` and API values before public release builds are ready.

## Current Project Structure

```text
mobile/
├── App.tsx
├── app.json
├── src/
│   ├── navigation/      # React Navigation setup
│   ├── platform/        # Storage, permissions, notifications, file access
│   ├── screens/         # Mobile screen components
│   └── shared/          # Shared API, data, monitoring, and types
└── docs/                # Mobile-specific documentation
```

For a deeper technical breakdown, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

## API Configuration

The mobile API base URL is selected in `mobile/src/shared/api.ts`:

- **iOS simulator:** `http://localhost:5000`
- **Android emulator:** `http://10.0.2.2:5000`
- **Production:** `expo.extra.apiUrl` from `mobile/app.json` (with a fallback placeholder URL)

For local development, start the root web/API app from the repo root with `npm run dev` before launching the mobile client.

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Platform Testing](./docs/PLATFORM_TESTING.md)
- [Store Optimization](./docs/STORE_OPTIMIZATION.md)

## License

Proprietary - VentureGuide © 2026
