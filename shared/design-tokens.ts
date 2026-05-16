/**
 * Single source of truth for visual design tokens.
 *
 * Consumed by:
 * - Tailwind theme (via `client/src/index.css` `@theme` block) — kept in sync manually
 * - Server-side email templates (which need brand colors as hex)
 * - Mobile app (`mobile/`) for cross-platform visual consistency
 * - Storybook / docs in the future
 *
 * When you change a value here, mirror it in `client/src/index.css`.
 */

export const brandColors = {
  50: "#f0f9ff",
  100: "#e0f2fe",
  200: "#bae6fd",
  300: "#7dd3fc",
  400: "#38bdf8",
  500: "#0ea5e9",
  600: "#0284c7",
  700: "#0369a1",
  800: "#075985",
  900: "#0c4a6e",
} as const;

export const semanticColors = {
  success: {
    subtle: "#d1fae5",
    base: "#10b981",
    strong: "#047857",
    foreground: "#ffffff",
  },
  warning: {
    subtle: "#fef3c7",
    base: "#f59e0b",
    strong: "#b45309",
    foreground: "#1f2937",
  },
  info: {
    subtle: "#dbeafe",
    base: "#3b82f6",
    strong: "#1d4ed8",
    foreground: "#ffffff",
  },
  danger: {
    subtle: "#fee2e2",
    base: "#ef4444",
    strong: "#b91c1c",
    foreground: "#ffffff",
  },
} as const;

export const radii = {
  sm: "0.5rem",
  md: "0.75rem",
  lg: "1rem",
  xl: "1.5rem",
  "2xl": "2rem",
  full: "9999px",
} as const;

export const spacing = {
  0: "0",
  1: "0.25rem", // 4px
  2: "0.5rem", // 8px
  3: "0.75rem", // 12px
  4: "1rem", // 16px
  6: "1.5rem", // 24px
  8: "2rem", // 32px
  12: "3rem", // 48px
  16: "4rem", // 64px
  24: "6rem", // 96px
} as const;

export const iconSizes = {
  sm: "0.75rem", // 12px — inline text icons
  md: "1rem", // 16px — buttons, list rows
  lg: "1.25rem", // 20px — card headers
  xl: "1.5rem", // 24px — section icons
} as const;

export const fonts = {
  sans: '"Inter", system-ui, sans-serif',
  heading: '"Plus Jakarta Sans", system-ui, sans-serif',
} as const;

export type BrandShade = keyof typeof brandColors;
export type SemanticTone = keyof typeof semanticColors;
export type IconSize = keyof typeof iconSizes;
