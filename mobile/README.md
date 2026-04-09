# VentureGuide Mobile

Cross-platform mobile application for VentureGuide business formation guidance platform.

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator (Mac) or Android Studio (for emulator)
- Expo Go app on physical device (for testing)

### Installation

```bash
cd mobile
npm install
```

### Development

```bash
# Start development server
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android
```

### Building for Production

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo account
eas login

# Build for iOS
npm run build:ios

# Build for Android
npm run build:android
```

## Project Structure

```
mobile/
├── App.tsx              # Entry point
├── src/
│   ├── shared/          # Code shared with web app
│   ├── platform/        # Platform-specific code
│   ├── navigation/      # Navigation configuration
│   └── screens/         # Screen components
└── docs/                # Documentation
```

## Architecture

This mobile app is built with React Native (Expo) and maximizes code reuse from the VentureGuide web application. The mobile experience intentionally focuses on an adapted 8-step flow for on-the-go use, while the web app retains the full 10-step experience:

- **Shared Code:** Business logic, data, and types from `src/shared/`
- **Platform Code:** iOS/Android specific implementations in `src/platform/`
- **UI Adaptation:** Mobile-optimized screens using React Native components

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for detailed architecture information.

## Key Features

- Adapted 8-step mobile business formation wizard (paired with the full 10-step web experience)
- AI-powered chat assistant
- Competitor comparison
- Resources and funding guides
- Push notifications for reminders
- Offline-capable with local storage

## Platform-Specific Considerations

### iOS

- Requires Xcode for native builds
- Uses iOS-specific permissions (Info.plist)
- App Store submission via App Store Connect

### Android

- Requires Android Studio for native builds
- Uses Android-specific permissions (Manifest)
- Play Store submission via Google Play Console

See [docs/PLATFORM_TESTING.md](./docs/PLATFORM_TESTING.md) for testing guidelines.
See [docs/STORE_OPTIMIZATION.md](./docs/STORE_OPTIMIZATION.md) for ASO guidelines.

## API Configuration

The app connects to the VentureGuide backend API:

- **Development (iOS Simulator):** `http://localhost:5000`
- **Development (Android Emulator):** `http://10.0.2.2:5000`
- **Production:** Configure in `app.json` extra.apiUrl

## License

Proprietary - VentureGuide © 2025
