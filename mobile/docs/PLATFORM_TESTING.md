# Platform-Specific Testing Guide

This document explains why compatibility testing must be handled separately for iOS and Android, and provides guidelines for comprehensive testing on each platform.

## Why Platform-Specific Testing is Required

### 1. Different Operating Systems & APIs

**iOS (Apple)**
- Runs on iOS/iPadOS operating systems
- Uses Cocoa Touch frameworks
- Permissions are requested declaratively in Info.plist
- Hardware access through iOS-specific APIs
- Swift/Objective-C runtime environment

**Android (Google)**
- Runs on Android OS (various versions)
- Uses Android SDK and Jetpack libraries
- Permissions are requested at runtime via manifest + code
- Hardware access through Android-specific APIs
- Java/Kotlin runtime (ART/Dalvik)

### 2. UI/UX Differences

| Aspect | iOS | Android |
|--------|-----|---------|
| Navigation | Edge swipe gestures, bottom tabs | Hardware/software back button, bottom nav |
| Status bar | Light/dark content, notch handling | Transparent, immersive mode options |
| Keyboards | iOS keyboard with autocorrect | Various keyboards (GBoard, Samsung, etc.) |
| Haptics | Taptic Engine | Various vibration patterns |
| Safe areas | Dynamic Island, notch, home indicator | Navigation bar, status bar, cutouts |

### 3. Device Fragmentation

**iOS Testing Requirements:**
- iPhone SE (small screen)
- iPhone 14/15 (standard)
- iPhone 14/15 Pro Max (large screen)
- iPad (tablet mode if supported)
- Different iOS versions (iOS 15, 16, 17)

**Android Testing Requirements:**
- Budget devices (2-3GB RAM)
- Mid-range devices
- Flagship devices
- Various screen sizes (5" to 7"+)
- Foldables (Samsung Fold/Flip)
- Different Android versions (11, 12, 13, 14)
- Different manufacturers (Samsung, Google, OnePlus, Xiaomi)

## Testing Checklist by Platform

### iOS-Specific Testing

```
□ Test on iPhone SE for small screen layout
□ Test on iPhone Pro Max for large screen
□ Test with VoiceOver accessibility enabled
□ Test Dynamic Type font scaling (small to accessibility sizes)
□ Test with Dark Mode
□ Verify Face ID/Touch ID integration (if applicable)
□ Test push notification permissions flow
□ Test camera/photo library permissions
□ Verify location permission prompts
□ Test background app refresh behavior
□ Test app state restoration after force quit
□ Test with Low Power Mode enabled
□ Test on cellular vs WiFi connections
□ Verify proper Safe Area handling (notch, Dynamic Island)
□ Test keyboard avoidance on all input screens
□ Test with iOS keyboard settings (autocorrect, predictive)
□ Verify deep linking functionality
□ Test app behavior during phone calls
□ Test with CarPlay (if applicable)
```

### Android-Specific Testing

```
□ Test on devices with 2-3GB RAM (performance)
□ Test on various screen densities (mdpi to xxxhdpi)
□ Test with TalkBack accessibility enabled
□ Test font scaling (Settings > Accessibility)
□ Test with Dark Mode / Dark theme
□ Verify runtime permission flows
□ Test push notification channels
□ Test with different keyboard apps
□ Test navigation gestures vs 3-button nav
□ Test app behavior when split-screen/multi-window
□ Test on foldable devices (fold/unfold states)
□ Test with Battery Saver mode enabled
□ Test Doze mode impact on background tasks
□ Test app behavior during incoming calls
□ Test with different locale/language settings
□ Test network transitions (WiFi ↔ cellular)
□ Test with various manufacturer skins (OneUI, OxygenOS, MIUI)
□ Verify proper handling of back button/gesture
□ Test app links and deep linking
□ Test with Android Auto (if applicable)
```

## Critical Differences in Behavior

### Push Notifications

**iOS:**
- Must request permission explicitly
- User can deny permanently
- Silent notifications for background updates
- Notification grouping is automatic
- Critical alerts require special entitlement

**Android:**
- Notifications allowed by default (Android 12 and below)
- Android 13+ requires explicit permission
- Notification channels for categorization
- Foreground services require persistent notification
- Heads-up notifications for high priority

### Background Processing

**iOS:**
- Background App Refresh (limited)
- Background fetch intervals controlled by iOS
- Push notifications can wake app briefly
- BGTaskScheduler for deferred work
- App terminated after ~3 minutes in background

**Android:**
- WorkManager for reliable background tasks
- Foreground services for long-running work
- Doze mode affects background execution
- Manufacturer battery optimization varies
- App keep-alive strategies needed for some OEMs

### File System Access

**iOS:**
- Sandboxed app container
- No access to other apps' files
- Photo library access requires permission
- iCloud integration for documents
- Files app integration

**Android:**
- Scoped storage (Android 10+)
- MediaStore for shared media
- SAF for document access
- External storage access changes by version
- Downloads folder access

## Automated Testing Strategy

### Unit Tests (Cross-Platform)
- Business logic in `shared/` directory
- Data validation and transformation
- API client logic
- State management reducers

### Integration Tests
- Test with mock API responses
- Database operations
- Storage operations

### Platform-Specific Tests

**iOS (XCTest/Detox):**
```javascript
// Example Detox test for iOS
describe('Formation Wizard iOS', () => {
  it('should handle keyboard avoidance', async () => {
    await element(by.id('businessNameInput')).tap();
    await expect(element(by.id('nextButton'))).toBeVisible();
  });
  
  it('should handle iOS back gesture', async () => {
    await element(by.id('step2')).tap();
    await device.swipe('right', 'slow');
    await expect(element(by.id('step1'))).toBeVisible();
  });
});
```

**Android (Espresso/Detox):**
```javascript
// Example Detox test for Android
describe('Formation Wizard Android', () => {
  it('should handle back button', async () => {
    await element(by.id('step2')).tap();
    await device.pressBack();
    await expect(element(by.id('step1'))).toBeVisible();
  });
  
  it('should handle runtime permissions', async () => {
    await element(by.id('cameraButton')).tap();
    await device.disableSynchronization();
    await element(by.text('Allow')).tap();
    await device.enableSynchronization();
  });
});
```

## CI/CD Pipeline Configuration

### iOS Build & Test
```yaml
ios-test:
  runs-on: macos-latest
  steps:
    - uses: actions/checkout@v4
    - name: Setup Node
      uses: actions/setup-node@v4
    - name: Install dependencies
      run: npm install
    - name: Install CocoaPods
      run: cd ios && pod install
    - name: Build iOS
      run: npx expo run:ios --configuration Release
    - name: Run Detox tests
      run: detox test --configuration ios.sim.release
```

### Android Build & Test
```yaml
android-test:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - name: Setup Node
      uses: actions/setup-node@v4
    - name: Setup Java
      uses: actions/setup-java@v4
      with:
        java-version: '17'
    - name: Install dependencies
      run: npm install
    - name: Build Android
      run: npx expo run:android --variant release
    - name: Run Detox tests
      run: detox test --configuration android.emu.release
```

## Pre-Release Testing Checklist

Before submitting to either store, complete these final tests:

1. **Fresh Install Test** - Install on a device with no previous version
2. **Upgrade Test** - Upgrade from previous version (if applicable)
3. **Network Conditions** - Test on slow 3G, airplane mode
4. **Memory Pressure** - Test when device is low on memory
5. **Accessibility** - Full screen reader testing
6. **Localization** - Test all supported languages
7. **Edge Cases** - Empty states, error handling, offline mode
8. **Performance** - Measure startup time, frame rates, memory usage
9. **Battery Impact** - Monitor battery drain during typical usage
10. **Crash Reporting** - Verify crash reports are collected

## Recommended Testing Tools

| Tool | iOS | Android | Purpose |
|------|-----|---------|---------|
| Detox | ✅ | ✅ | E2E automation |
| XCTest | ✅ | ❌ | iOS unit/UI tests |
| Espresso | ❌ | ✅ | Android UI tests |
| Appium | ✅ | ✅ | Cross-platform automation |
| Firebase Test Lab | ✅ | ✅ | Cloud device testing |
| BrowserStack | ✅ | ✅ | Real device cloud |
| Flipper | ✅ | ✅ | Debugging/profiling |
