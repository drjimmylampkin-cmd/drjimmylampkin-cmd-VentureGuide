import React from "react";
import { typography, fontFamily, type TypographyVariant } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface TextProps {
  variant?: TypographyVariant;
  /**
   * Apply the heading font family (`fontFamily.heading`).
   *
   * Named `heading` (not `isHeading`) to keep the JSX API concise:
   * `<Text variant="heading" heading>`. Internally destructured as
   * `isHeading` to avoid shadowing the `"heading"` variant value.
   */
  heading?: boolean;
  muted?: boolean;
  color?: string;
  align?: "auto" | "left" | "right" | "center" | "justify";
  weight?: string;
  style?: React.CSSProperties | React.CSSProperties[];
  children?: React.ReactNode;
  className?: string;
  /** Maps to the DOM `role` attribute on the rendered tag. */
  accessibilityRole?: string;
  numberOfLines?: number;
  testID?: string;
  /** Forwarded as the `id` attribute. Used by Input for aria-describedby linking. */
  nativeID?: string;
  /** When set, renders as `<label htmlFor>` instead of the variant-derived tag. Web-only. */
  htmlFor?: string;
}

const VARIANT_TAG: Record<TypographyVariant, keyof React.JSX.IntrinsicElements> = {
  display: "h1",
  heading: "h2",
  title: "h3",
  bodyLarge: "p",
  body: "p",
  caption: "span",
};

export function Text({
  variant = "body",
  heading: isHeading = false,
  muted = false,
  color,
  align,
  weight,
  style,
  className,
  children,
  numberOfLines,
  testID,
  accessibilityRole,
  nativeID,
  htmlFor,
  ...rest
}: TextProps) {
  const theme = useSharedUITheme();
  const base = typography[variant];
  const Tag = htmlFor ? "label" : VARIANT_TAG[variant];

  const composed: React.CSSProperties = {
    fontSize: base.fontSize,
    lineHeight: `${base.lineHeight}px`,
    fontWeight: (weight ?? base.fontWeight) as React.CSSProperties["fontWeight"],
    fontFamily: isHeading ? fontFamily.heading : fontFamily.sans,
    color: color ?? (muted ? theme.surface.mutedForeground : theme.surface.foreground),
    textAlign: align,
    margin: 0,
    ...(numberOfLines !== undefined
      ? {
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: numberOfLines,
          WebkitBoxOrient: "vertical" as const,
        }
      : {}),
    ...(Array.isArray(style)
      ? Object.assign({}, ...style.filter(Boolean))
      : style ?? {}),
  };

  return (
    <Tag
      className={className}
      style={composed}
      data-testid={testID}
      id={nativeID}
      role={accessibilityRole}
      {...(htmlFor ? { htmlFor } : {})}
      {...rest}
    >
      {children}
    </Tag>
  );
}
