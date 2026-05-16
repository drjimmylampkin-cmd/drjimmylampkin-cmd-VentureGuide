import React from "react";
import {
  Pressable,
  type PressableProps,
  type ViewStyle,
  type GestureResponderEvent,
  ActivityIndicator,
} from "react-native";
import { Text } from "./Text";
import { colors, radius, spacing } from "./tokens";
import { useSharedUITheme } from "./Theme";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  /** Label rendered inside the button. */
  children: React.ReactNode;
  /** Optional element rendered before the label (e.g. an icon). */
  leading?: React.ReactNode;
  /** Optional element rendered after the label. */
  trailing?: React.ReactNode;
}

const PADDING: Record<ButtonSize, { px: number; py: number }> = {
  sm: { px: spacing.sm, py: spacing.xs },
  md: { px: spacing.md, py: spacing.sm },
  lg: { px: spacing.lg, py: spacing.md },
};

const FONT_SIZE: Record<ButtonSize, "caption" | "body" | "bodyLarge"> = {
  sm: "caption",
  md: "body",
  lg: "bodyLarge",
};

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  disabled,
  children,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const theme = useSharedUITheme();
  const padding = PADDING[size];
  const isDisabled = disabled || loading;

  const palette = (() => {
    switch (variant) {
      case "primary":
        return {
          bg: colors.brand[600],
          bgPressed: colors.brand[700],
          fg: "#ffffff",
          border: "transparent",
        };
      case "secondary":
        return {
          bg: theme.surface.muted,
          bgPressed: theme.surface.border,
          fg: theme.surface.foreground,
          border: theme.surface.border,
        };
      case "ghost":
        return {
          bg: "transparent",
          bgPressed: theme.surface.muted,
          fg: theme.surface.foreground,
          border: "transparent",
        };
      case "danger":
        return {
          bg: colors.danger.base,
          bgPressed: colors.danger.strong,
          fg: colors.danger.foreground,
          border: "transparent",
        };
    }
  })();

  const handlePress = (event: GestureResponderEvent) => {
    if (isDisabled) return;
    onPress?.(event);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={accessibilityLabel}
      onPress={handlePress}
      disabled={isDisabled}
      style={({ pressed }): ViewStyle => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingHorizontal: padding.px,
        paddingVertical: padding.py,
        borderRadius: radius.md,
        backgroundColor: pressed && !isDisabled ? palette.bgPressed : palette.bg,
        borderWidth: variant === "secondary" ? 1 : 0,
        borderColor: palette.border,
        opacity: isDisabled ? 0.6 : 1,
        alignSelf: fullWidth ? "stretch" : "flex-start",
      })}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        leading
      )}
      <Text variant={FONT_SIZE[size]} weight="600" color={palette.fg}>
        {children}
      </Text>
      {!loading && trailing}
    </Pressable>
  );
}
