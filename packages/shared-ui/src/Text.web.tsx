import React from "react";
import { typography, fontFamily, type TypographyVariant } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface TextProps {
  variant?: TypographyVariant;
  heading?: boolean;
  muted?: boolean;
  color?: string;
  align?: "auto" | "left" | "right" | "center" | "justify";
  weight?: string;
  style?: React.CSSProperties | React.CSSProperties[];
  children?: React.ReactNode;
  className?: string;
  accessibilityRole?: string;
  numberOfLines?: number;
  testID?: string;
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
  ...rest
}: TextProps) {
  const theme = useSharedUITheme();
  const base = typography[variant];
  const Tag = VARIANT_TAG[variant];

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
      {...rest}
    >
      {children}
    </Tag>
  );
}
