import React from "react";
import {
  Text as RNText,
  type TextProps as RNTextProps,
  type TextStyle,
} from "react-native";
import { typography, fontFamily, type TypographyVariant } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  /** Use heading typeface (Plus Jakarta Sans). Default false. */
  heading?: boolean;
  /** Use the muted foreground color rather than primary text. */
  muted?: boolean;
  /** Explicit color overrides the theme. */
  color?: string;
  align?: TextStyle["textAlign"];
  weight?: TextStyle["fontWeight"];
  /**
   * Web-only utility classes. Ignored on native (RN has no className
   * concept). Use sparingly — prefer the typography variants and
   * theme tokens so styling stays portable.
   */
  className?: string;
  children?: React.ReactNode;
}

export function Text({
  variant = "body",
  heading = false,
  muted = false,
  color,
  align,
  weight,
  style,
  ...rest
}: TextProps) {
  const theme = useSharedUITheme();
  const base = typography[variant];

  const composed: TextStyle = {
    ...base,
    fontFamily: heading ? fontFamily.heading : fontFamily.sans,
    color: color ?? (muted ? theme.surface.mutedForeground : theme.surface.foreground),
    textAlign: align,
    fontWeight: weight ?? base.fontWeight,
  };

  // react-native-web passes unknown props (including className) through
  // to the underlying DOM element, so this is automatically web-aware
  // without a separate .web.tsx override. The override exists only when
  // a component needs to opt into richer web-only behavior (responsive
  // classes, CSS pseudo-states, etc.).
  return <RNText {...rest} style={[composed, style]} />;
}
