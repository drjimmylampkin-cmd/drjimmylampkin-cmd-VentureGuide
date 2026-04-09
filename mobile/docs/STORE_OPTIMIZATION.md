# App Store & Google Play Optimization Guide

This document provides comprehensive guidelines for App Store Optimization (ASO) and the differences between iOS App Store and Google Play Store requirements.

## Overview: Why Store Optimization Differs

Apple's App Store and Google Play Store have fundamentally different:

- Review processes and timelines
- Metadata requirements and limits
- Screenshot specifications
- Search algorithms
- Monetization policies
- Update mechanisms

## App Store (iOS) Requirements

### App Information

| Field            | Limit           | Notes                                  |
| ---------------- | --------------- | -------------------------------------- |
| App Name         | 30 characters   | Appears in search, use keywords wisely |
| Subtitle         | 30 characters   | Secondary marketing text               |
| Promotional Text | 170 characters  | Can be updated without new build       |
| Description      | 4000 characters | Not indexed for search                 |
| Keywords         | 100 characters  | Comma-separated, highly indexed        |
| What's New       | 4000 characters | Release notes for updates              |

### Screenshots Requirements

**iPhone Screenshots:**

- 6.7" Display (iPhone 14 Pro Max): 1290 x 2796 pixels
- 6.5" Display (iPhone 11 Pro Max): 1284 x 2778 pixels
- 5.5" Display (iPhone 8 Plus): 1242 x 2208 pixels
- Minimum 3, maximum 10 screenshots per localization

**iPad Screenshots:**

- 12.9" Display: 2048 x 2732 pixels
- 11" Display: 1668 x 2388 pixels

**Best Practices:**

- First 3 screenshots most important (visible before scroll)
- Use captions overlaid on screenshots
- Show actual app UI, not just marketing graphics
- Portrait orientation recommended
- Highlight key features in order of importance

### App Preview (Video)

- Duration: 15-30 seconds
- Resolution: Match screenshot resolutions
- No "download now" or pricing calls to action
- Captured from device (no external footage)
- Audio optional but recommended

### App Store Review Guidelines (Key Points)

1. **Safety** - No harmful content, accurate privacy disclosures
2. **Performance** - App must work as described, no crashes
3. **Business** - Clear pricing, no hidden fees, proper subscriptions
4. **Design** - Follow HIG, proper use of iOS features
5. **Legal** - Proper licenses, gambling laws, healthcare compliance

### iOS-Specific Metadata

- **App Privacy Details** - Mandatory data collection disclosure
- **App Tracking Transparency** - Required for tracking
- **Age Rating** - Self-reported content questionnaire
- **Categories** - Primary and secondary category selection
- **SKAdNetwork** - Required for ad attribution

### Submission Process

1. Create app in App Store Connect
2. Configure app information and pricing
3. Upload build via Xcode or Transporter
4. Add screenshots and metadata
5. Submit for review (typically 24-48 hours)
6. Address any rejection feedback
7. Release immediately or schedule

---

## Google Play Store Requirements

### App Information

| Field             | Limit           | Notes                     |
| ----------------- | --------------- | ------------------------- |
| App Title         | 30 characters   | Highly weighted in search |
| Short Description | 80 characters   | Appears in search results |
| Full Description  | 4000 characters | Indexed for search        |
| Release Notes     | 500 characters  | Per update                |

### Screenshots Requirements

**Phone Screenshots:**

- Minimum: 320px on any side
- Maximum: 3840px on any side
- Aspect ratio: 16:9 or 9:16
- 2-8 screenshots required

**7" Tablet & 10" Tablet:**

- Similar specs, recommended if targeting tablets

**Best Practices:**

- First 3 visible without scrolling
- Use promotional graphics, not just raw screenshots
- Show app value proposition clearly
- Localize for major markets

### Feature Graphic (Required)

- Size: 1024 x 500 pixels
- Displayed at top of listing
- No transparency
- Critical for discoverability

### App Icon

- Size: 512 x 512 pixels
- 32-bit PNG (with alpha)
- No rounded corners (Google applies them)

### Promotional Video

- YouTube video link
- Any length (30-60 seconds recommended)
- Landscape orientation preferred
- Can include external footage
- Must be unlisted or public

### Google Play Content Policies (Key Points)

1. **Restricted Content** - No violence, adult content, hate speech
2. **Privacy & Security** - Data safety form required
3. **Monetization** - Google Play Billing for digital goods
4. **Ads** - Must not be deceptive, proper disclosure
5. **Store Listing** - Accurate description, no misleading info

### Android-Specific Metadata

- **Data Safety Form** - Mandatory privacy disclosure
- **Content Rating** - IARC questionnaire
- **Target Audience** - Age groups for content
- **App Categories** - Single category selection
- **Tags** - Up to 5 tags for discoverability

### Release Tracks

| Track      | Purpose                                 |
| ---------- | --------------------------------------- |
| Internal   | Up to 100 testers, instant availability |
| Closed     | Selected testers, review required       |
| Open       | Public beta, optional sign-up           |
| Production | Full public release                     |

### Submission Process

1. Create app in Google Play Console
2. Complete app content questionnaire
3. Set up pricing and distribution
4. Upload AAB (Android App Bundle)
5. Add store listing assets
6. Submit for review (typically hours to 3 days)
7. Address any policy violations
8. Manage staged rollout

---

## Side-by-Side Comparison

| Aspect              | App Store (iOS)               | Google Play (Android) |
| ------------------- | ----------------------------- | --------------------- |
| Review Time         | 24-48 hours typical           | Hours to 3 days       |
| App Name            | 30 characters                 | 30 characters         |
| Subtitle            | 30 characters                 | N/A                   |
| Short Description   | N/A                           | 80 characters         |
| Description Search  | Not indexed                   | Fully indexed         |
| Keywords Field      | 100 characters                | N/A (use description) |
| Screenshots Min/Max | 3-10 per device               | 2-8 per device        |
| Video               | App Preview (device-captured) | YouTube link          |
| Feature Graphic     | N/A                           | Required (1024x500)   |
| Review Strictness   | Very strict                   | Moderately strict     |
| Rejections          | Common, detailed feedback     | Less common           |
| Updates             | Full review                   | Usually faster        |
| Staged Rollout      | Phased release (7 days)       | Percentage-based      |
| Pre-orders          | Up to 180 days                | Pre-registration      |

---

## ASO Best Practices

### Keyword Strategy

**iOS:**

- Use all 100 characters in Keywords field
- No spaces after commas
- No duplicates with App Name
- Singular vs plural both rank
- Update keywords with each version

**Android:**

- Integrate keywords naturally in description
- Title and short description are critical
- Long-tail keywords in full description
- Update description regularly

### Localization Priority

| Market      | Language           | Store              |
| ----------- | ------------------ | ------------------ |
| USA         | English (US)       | Both               |
| UK/AU       | English (UK/AU)    | Both               |
| Germany     | German             | Both               |
| France      | French             | Both               |
| Japan       | Japanese           | Both               |
| China       | Simplified Chinese | iOS only (no Play) |
| Brazil      | Portuguese (BR)    | Both               |
| Spain/LATAM | Spanish            | Both               |

### Rating & Reviews Strategy

- Prompt for reviews after positive moments
- Use in-app review APIs (StoreKit / Play In-App Review)
- Respond to all negative reviews
- Don't incentivize reviews (against policies)
- Monitor and report fake reviews

### Conversion Rate Optimization

1. **A/B Test Icons** - Use store experiments
2. **Optimize First Screenshot** - Most viewed
3. **Feature Graphic Impact** - Android only
4. **Video Engagement** - Increases conversion 10-30%
5. **Description Structure** - Key features first

---

## VentureGuide Store Listing Recommendations

### App Name

```
iOS: VentureGuide - Start a Business
Android: VentureGuide - Start a Business
```

### iOS Keywords (100 characters)

```
LLC,business formation,startup,entrepreneur,incorporate,register business,small business,legal
```

### Short Description (Android - 80 characters)

```
Launch your LLC or corporation in minutes. Free business formation guidance.
```

### Key Features to Highlight

1. Free mobile-first 8-step business formation wizard linked to the full 10-step web experience
2. AI-powered business assistant
3. 50-state compliance support
4. Competitor price comparison
5. Banking and funding resources

### Screenshot Sequence

1. Hero - "Launch Your Business in Minutes"
2. Formation Wizard - Step-by-step guide
3. AI Chat - Get instant answers
4. Compare Services - See pricing
5. Resources - Everything you need

### Age Rating

- iOS: 4+ (no objectionable content)
- Android: Everyone

### Categories

- iOS: Primary: Business, Secondary: Finance
- Android: Business

---

## Post-Launch Monitoring

### Metrics to Track

| Metric                  | Tool                  | Frequency |
| ----------------------- | --------------------- | --------- |
| Downloads               | Store Console         | Daily     |
| Conversion Rate         | Store Console         | Weekly    |
| Keyword Rankings        | AppFollow/SensorTower | Weekly    |
| Ratings & Reviews       | Store Console         | Daily     |
| Crashes                 | Firebase/Sentry       | Real-time |
| Revenue (if applicable) | Store Console         | Daily     |

### Update Cadence

- **Bug fixes:** As needed (same-day for critical)
- **Minor features:** Every 2-4 weeks
- **Major updates:** Every 1-3 months
- **Store listing refresh:** Monthly

This ensures fresh content and signals active development to both stores.
