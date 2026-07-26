# VentureGuide mobile store release

This is a release-integrity checklist, not marketing approval. Store copy and screenshots must describe behavior verified in the exact signed binary.

## Repository metadata

- App name: VentureGuide
- Expo slug: `ventureguide`
- iOS bundle ID: `com.ventureguide.app`
- Android package: `com.ventureguide.app`
- iOS tablet support: enabled

Confirm these identifiers belong to the correct Apple, Google, and EAS accounts before building.

## Build path

```bash
cd mobile
npm run build:ios
npm run build:android
```

Use internal/preview distribution first. Run submit commands only after approval:

```bash
npm run submit:ios
npm run submit:android
```

## Claim boundaries

Do not market the app as:

- filing a business with a government agency when the provider returns manual review;
- determining legal, tax, license, or compliance obligations;
- approving funding, underwriting, or investment readiness;
- providing production ML when the response is heuristic shadow/fallback;
- providing a mobile-native flow merely because a screen file exists;
- offering a price, plan, document count, funding count, or jurisdiction count that was not verified in the release environment.

Use clear educational/advisory language and expose links to official sources where applicable.

## Submission checklist

- [ ] Exact source commit and signed binary identifiers recorded
- [ ] Platform test matrix passed
- [ ] API compatibility and production release SHA verified
- [ ] Privacy, terms, support, and account-deletion URLs live
- [ ] Apple privacy nutrition and Google Data safety forms match actual collection/use
- [ ] Permission declarations match reachable features
- [ ] Deep-link association verified
- [ ] Accessibility review passed
- [ ] Screenshots and description match the binary
- [ ] Pricing and subscription disclosures match the live store/Stripe configuration
- [ ] Crash monitoring, staged rollout, support, and rollback ownership confirmed

## Listing approach

Position VentureGuide as an educational business-launch companion with guided planning, resources, and clearly qualified AI assistance. Avoid guarantees. Use screenshots that show the actual formation guidance, provenance/status labels, and reachable mobile navigation.

