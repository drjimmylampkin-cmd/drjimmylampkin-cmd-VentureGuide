import React from "react";
import { View, type ViewProps, type ViewStyle } from "react-native";
import { spacing, radius, type SpacingKey, type RadiusKey } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface BoxProps extends ViewProps {
  /** Padding on all sides — one of the token keys. */
  p?: SpacingKey;
  px?: SpacingKey;
  py?: SpacingKey;
  /** Gap between flex children. */
  gap?: SpacingKey;
  /** Corner radius. */
  rounded?: RadiusKey;
  /** Background — `surface`, `muted`, or a raw color string. */
  background?: "surface" | "muted" | "transparent" | (string & {});
  /** Optional 1px border using the theme border color. */
  bordered?: boolean;
  /** Flex direction shorthand. */
  direction?: "row" | "column";
  // React 19 no longer auto-includes children on function components,
  // and RNW's ViewProps doesn't ship explicit children types, so we
  // declare it here.
  children?: React.ReactNode;
}

export function Box({
  p,
  px,
  py,
  gap,
  rounded,
  background,
  bordered,
  direction,
  style,
  ...rest
}: BoxProps) {
  const theme = useSharedUITheme();
  const resolvedBg =
    background === "surface"
      ? theme.surface.background
      : background === "muted"
        ? theme.surface.muted
        : background === "transparent" || background === undefined
          ? undefined
          : background;

  const composed: ViewStyle = {
    padding: p !== undefined ? spacing[p] : undefined,
    paddingHorizontal: px !== undefined ? spacing[px] : undefined,
    paddingVertical: py !== undefined ? spacing[py] : undefined,
    gap: gap !== undefined ? spacing[gap] : undefined,
    borderRadius: rounded !== undefined ? radius[rounded] : undefined,
    backgroundColor: resolvedBg,
    borderWidth: bordered ? 1 : undefined,
    borderColor: bordered ? theme.surface.border : undefined,
    flexDirection: direction,
  };

  return <View {...rest} style={[composed, style]} />;
}
