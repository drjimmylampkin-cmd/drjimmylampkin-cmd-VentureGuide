/**
 * Cross-platform token bridge.
 *
 * Re-exports the canonical tokens from the repo-root `shared/design-tokens`
 * and exposes a few helpers (numeric spacing, color lookups) tuned for the
 * React Native StyleSheet API. Web (via react-native-web) and native
 * consumers read identical numbers, so a `padding: tokens.spacing.md`
 * yields the same 16px on both platforms.
 *
 * We resolve `../../../shared/design-tokens` using a relative path rather
 * than a tsconfig alias so this package compiles standalone with its
 * sibling tsconfig.json.
 */
import {
  brandColors,
  semanticColors,
  radii,
  spacing as rawSpacing,
  iconSizes as rawIconSizes,
  fonts,
} from "../../../shared/design-tokens";

const remToPx = (rem: string): number => {
  const value = Number.parseFloat(rem);
  if (Number.isNaN(value)) return 0;
  if (rem.endsWith("px")) return value;
  return value * 16;
};

export const spacing = {
  xs: remToPx(rawSpacing[1]), // 4
  sm: remToPx(rawSpacing[2]), // 8
  md: remToPx(rawSpacing[4]), // 16
  lg: remToPx(rawSpacing[6]), // 24
  xl: remToPx(rawSpacing[8]), // 32
  "2xl": remToPx(rawSpacing[12]), // 48
  "3xl": remToPx(rawSpacing[16]), // 64
} as const;
export type SpacingKey = keyof typeof spacing;

export const radius = {
  sm: remToPx(radii.sm),
  md: remToPx(radii.md),
  lg: remToPx(radii.lg),
  xl: remToPx(radii.xl),
  "2xl": remToPx(radii["2xl"]),
  full: 9999,
} as const;
export type RadiusKey = keyof typeof radius;

export const iconSize = {
  sm: remToPx(rawIconSizes.sm),
  md: remToPx(rawIconSizes.md),
  lg: remToPx(rawIconSizes.lg),
  xl: remToPx(rawIconSizes.xl),
} as const;
export type IconSizeKey = keyof typeof iconSize;

export const colors = {
  brand: brandColors,
  success: semanticColors.success,
  warning: semanticColors.warning,
  info: semanticColors.info,
  danger: semanticColors.danger,
  // Neutral surface colors aligned with the web theme's light mode.
  // Dark mode is layered on top via the Theme context (see Box / Text).
  surface: {
    background: "#ffffff",
    foreground: "#0f172a",
    muted: "#f1f5f9",
    mutedForeground: "#64748b",
    border: "#e2e8f0",
  },
  surfaceDark: {
    background: "#0b1220",
    foreground: "#f8fafc",
    muted: "#1e293b",
    mutedForeground: "#94a3b8",
    border: "#334155",
  },
} as const;

export const fontFamily = {
  sans: fonts.sans,
  heading: fonts.heading,
} as const;

export const typography = {
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: "400" as const },
  title: { fontSize: 20, lineHeight: 28, fontWeight: "600" as const },
  heading: { fontSize: 28, lineHeight: 34, fontWeight: "700" as const },
  display: { fontSize: 40, lineHeight: 48, fontWeight: "800" as const },
} as const;
export type TypographyVariant = keyof typeof typography;
