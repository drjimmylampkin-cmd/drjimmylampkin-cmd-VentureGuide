import React from "react";
import { typography, fontFamily, type TypographyVariant } from "./tokens";
import { useSharedUITheme } from "./Theme";
import type { TextProps as BaseTextProps } from "./Text";

/**
 * Web-only Text override. Vite picks this file up before the platform-
 * neutral `Text.tsx` thanks to the `.web.tsx` extension declared in
 * vite.config.ts (root `resolve.extensions`).
 *
 * Why a separate file? When a component needs DOM-only affordances —
 * Tailwind responsive classes, CSS pseudo-states (`:hover`, `:focus-
 * within`), text-decoration utilities — they're awkward to express in
 * the React Native StyleSheet API. This override renders a real DOM
 * <span>/<p>/<h*> element and combines token-driven inline styles with
 * className passthrough. The native build keeps the lean RN
 * implementation.
 */

const TAG_FOR_VARIANT: Record<TypographyVariant, keyof React.JSX.IntrinsicElements> = {
  caption: "span",
  body: "p",
  bodyLarge: "p",
  title: "h3",
  heading: "h2",
  display: "h1",
};

export type { TextProps } from "./Text";

export function Text({
  variant = "body",
  heading = false,
  muted = false,
  color,
  align,
  weight,
  className,
  style,
  children,
  ...rest
}: BaseTextProps) {
  const theme = useSharedUITheme();
  const base = typography[variant];
  const Tag = TAG_FOR_VARIANT[variant] as React.ElementType;

  const inlineStyle: React.CSSProperties = {
    margin: 0,
    fontSize: base.fontSize,
    lineHeight: `${base.lineHeight}px`,
    fontWeight: weight ?? base.fontWeight,
    fontFamily: heading ? fontFamily.heading : fontFamily.sans,
    color: color ?? (muted ? theme.surface.mutedForeground : theme.surface.foreground),
    textAlign: align === "auto" ? undefined : align,
    ...(style as React.CSSProperties | undefined),
  };

  // We deliberately forward className so consumers can layer Tailwind
  // utilities (responsive sizing, dark-mode overrides, hover states).
  return (
    <Tag className={className} style={inlineStyle} {...rest}>
      {children}
    </Tag>
  );
}
