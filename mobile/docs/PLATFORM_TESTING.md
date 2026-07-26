# VentureGuide mobile testing

The workspace provides ESLint and Jest commands plus Expo development flows. It does not currently contain a committed native end-to-end harness, so manual device evidence is required for a release.

## Automated checks

```bash
cd mobile
npm ci
npm run lint
npm test
```

From the repository root, also run the root type, test, integrity, and build gates because mobile shares contracts and UI packages.

## Development smoke

Start the API from the root:

```bash
npm run dev
```

Then start Expo:

```bash
cd mobile
npm start
```

Verify on iOS and Android:

- startup, splash, navigation, resume, and back behavior;
- formation and every reachable screen;
- login/session expiry/logout and authorization errors;
- API loading, timeout, offline, retry, and malformed-response behavior;
- persistence without sensitive-data leakage;
- notifications and permission denial/re-enable paths;
- deep links, external links, document/file sharing, and image/location flows;
- large fonts, screen readers, color contrast, keyboard, and safe areas;
- provenance for manual review, informational guidance, AI mode, and ML mode.

## Release matrix

Record OS/device versions, binary build identifiers, release commit, API release SHA, tester, and result. Include at least:

- current and previous supported iOS major version;
- current and previous supported Android API level;
- small and large phone layouts;
- one physical device per platform;
- clean install and upgrade from the previous release;
- background/resume and network transition.

Expo Go is not sufficient release evidence. Test signed preview/store binaries because permissions, updates, links, signing, and native configuration differ.

## Configuration checks

- production API uses HTTPS and returns the expected release;
- `ventureguide.com` URLs are controlled and live, or release profiles override them;
- Apple associated-domain and Android asset-link files match the signed identifiers;
- app permissions match features actually reachable in the candidate;
- crash/error telemetry is configured without sensitive payloads;
- EAS project, signing owners, update channel, and rollback path are approved.

## Known coverage gap

No Detox/Appium/native E2E harness is committed. Add automated critical-journey tests before relying on mobile CI as the primary store gate. Until then, retain the manual matrix and screenshots/logs as release evidence.

