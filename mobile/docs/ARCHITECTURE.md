# VentureGuide Mobile Architecture

## Overview

VentureGuide Mobile is a cross-platform mobile application built with React Native (Expo) that provides the same business formation guidance as the web application. This document outlines the architecture, code organization, and patterns used.

## Technology Stack

- **Framework:** React Native with Expo SDK 51
- **Language:** TypeScript
- **Navigation:** React Navigation 6
- **State Management:** React Query (TanStack Query) + React hooks
- **Storage:** AsyncStorage for local persistence
- **API Communication:** Fetch API with streaming support
- **UI:** Custom components with Expo vector icons

## Project Structure

```
mobile/
├── App.tsx                    # App entry point, providers, splash screen
├── app.json                   # Expo configuration
├── package.json               # Dependencies
├── tsconfig.json              # TypeScript configuration
│
├── assets/                    # Static assets (icons, splash, images)
│
├── src/
│   ├── shared/                # Code shared with web application
│   │   ├── data.ts            # Business data (states, competitors, etc.)
│   │   ├── types.ts           # TypeScript type definitions
│   │   └── api.ts             # API client and utilities
│   │
│   ├── platform/              # Platform-specific implementations
│   │   ├── storage.ts         # AsyncStorage wrapper
│   │   ├── notifications.ts   # Push notification handling
│   │   ├── permissions.ts     # Permission requests (camera, location)
│   │   └── fileAccess.ts      # File system operations
│   │
│   ├── navigation/            # Navigation configuration
│   │   └── RootNavigator.tsx  # Tab and stack navigators
│   │
│   ├── screens/               # Screen components
│   │   ├── HomeScreen.tsx     # Landing/dashboard
│   │   ├── FormationScreen.tsx # adapted 8-step mobile wizard (web keeps the full 10-step flow)
│   │   ├── ResourcesScreen.tsx # Business resources
│   │   ├── FundingScreen.tsx  # Banking & funding options
│   │   ├── SettingsScreen.tsx # User preferences
│   │   ├── ChatScreen.tsx     # AI assistant chat
│   │   ├── CompetitorDetailScreen.tsx
│   │   └── StepDetailScreen.tsx
│   │
│   ├── components/            # Reusable UI components
│   │   └── (component files)
│   │
│   ├── hooks/                 # Custom React hooks
│   │   └── (hook files)
│   │
│   └── utils/                 # Utility functions
│       └── (utility files)
│
└── docs/                      # Documentation
    ├── ARCHITECTURE.md        # This file
    ├── PLATFORM_TESTING.md    # Testing guide
    └── STORE_OPTIMIZATION.md  # ASO guide
```

## Code Sharing Strategy

### Shared Code (`src/shared/`)

Code in this directory is designed to work identically on web and mobile:

| File       | Contents                    | Usage                          |
| ---------- | --------------------------- | ------------------------------ |
| `data.ts`  | Static business data, types | Same data on all platforms     |
| `types.ts` | TypeScript interfaces       | Type safety across platforms   |
| `api.ts`   | API client                  | Adapted for React Native fetch |

**Key Principle:** Shared code should have no platform-specific imports. Any React Native or DOM-specific code must be in platform directories.

### Platform-Specific Code (`src/platform/`)

This directory contains mobile-specific implementations:

| File               | Purpose            | Web Equivalent              |
| ------------------ | ------------------ | --------------------------- |
| `storage.ts`       | AsyncStorage       | localStorage/sessionStorage |
| `notifications.ts` | Push notifications | None (or web push)          |
| `permissions.ts`   | Device permissions | Browser permissions API     |
| `fileAccess.ts`    | File system        | File API                    |

**Pattern:** Each platform file exports a service object with async methods, allowing for easy mocking and testing.

## Navigation Architecture

```
RootNavigator (Stack)
├── MainTabs (Bottom Tab Navigator)
│   ├── Home Tab → HomeScreen
│   ├── Formation Tab → FormationScreen
│   ├── Resources Tab → ResourcesScreen
│   ├── Funding Tab → FundingScreen
│   └── Settings Tab → SettingsScreen
│
├── Chat → ChatScreen (Modal/Stack)
├── CompetitorDetail → CompetitorDetailScreen
└── StepDetail → StepDetailScreen
```

### Navigation Type Safety

```typescript
// Type definitions for navigation params
export type RootStackParamList = {
  MainTabs: undefined;
  Chat: undefined;
  CompetitorDetail: { competitorId: string };
  StepDetail: { stepId: number };
};

export type MainTabParamList = {
  Home: undefined;
  Formation: undefined;
  Resources: undefined;
  Funding: undefined;
  Settings: undefined;
};
```

## State Management

### Local Component State

- Form inputs and UI state
- Wizard step progress
- Chat message history

### React Query (Server State)

- API responses cached and managed
- Background refetching
- Optimistic updates

### AsyncStorage (Persistent State)

- User preferences (notifications, theme)
- Formation wizard progress
- Session data

## API Communication

### Standard Requests

```typescript
const response = await api.get<Conversation[]>("/api/conversations");
```

### Streaming Requests (Chat)

```typescript
await streamingRequest(
  `/api/conversations/${id}/messages`,
  { content: text },
  (chunk) => appendToMessage(chunk),
);
```

### Platform-Aware Base URL

```typescript
const getBaseUrl = (): string => {
  if (__DEV__) {
    if (Platform.OS === "android") {
      return "http://10.0.2.2:5000"; // Android emulator
    }
    return "http://localhost:5000"; // iOS simulator
  }
  return "https://api.ventureguide.com";
};
```

## Platform-Specific Handling

### Permissions

**iOS** - Declarative in Info.plist + runtime check:

```typescript
// Defined in app.json/Info.plist
"NSCameraUsageDescription": "VentureGuide uses the camera..."

// Runtime check in code
const { status } = await ImagePicker.requestCameraPermissionsAsync();
```

**Android** - Manifest + runtime request:

```typescript
// Defined in app.json/AndroidManifest.xml
"permissions": ["CAMERA"]

// Runtime request
const granted = await PermissionsAndroid.request(
  PermissionsAndroid.PERMISSIONS.CAMERA,
  { title: 'Camera Permission', ... }
);
```

### Notifications

**iOS:**

- Requires explicit permission request
- Notification content set in code
- Uses APNs (Apple Push Notification service)

**Android:**

- Notification channels required (Android 8+)
- Different notification styling options
- Uses FCM (Firebase Cloud Messaging)

### File Access

**iOS:**

- Sandboxed document directory
- iCloud backup considerations
- Photo library access via ImagePicker

**Android:**

- Scoped storage (Android 10+)
- Different file access patterns by OS version
- SAF for document selection

## Security Considerations

1. **API Keys:** Never stored in code, use environment variables
2. **Sensitive Data:** Use secure storage (not plain AsyncStorage for secrets)
3. **Network:** HTTPS only in production
4. **Input Validation:** Server-side validation for all inputs
5. **Token Storage:** Use secure enclave when available

## Performance Optimizations

1. **List Rendering:** FlatList with proper keyExtractor
2. **Image Caching:** Expo image caching
3. **Code Splitting:** Lazy loading for detail screens
4. **Memoization:** useMemo/useCallback where beneficial
5. **Bundle Size:** Tree shaking, no unused imports

## Testing Strategy

See [PLATFORM_TESTING.md](./PLATFORM_TESTING.md) for detailed testing guidelines.

## Deployment

1. **Development:** `expo start` with development client
2. **Preview:** EAS Build for internal testing
3. **Production:** EAS Submit to App Store/Play Store

See [STORE_OPTIMIZATION.md](./STORE_OPTIMIZATION.md) for store submission guidelines.
