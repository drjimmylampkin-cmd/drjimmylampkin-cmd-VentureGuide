import React, { useId } from "react";
import {
  View,
  TextInput,
  type TextInputProps,
  type ViewStyle,
  type TextStyle,
} from "react-native";
import { Text } from "./Text";
import { spacing, radius, colors, typography } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface InputProps extends Omit<TextInputProps, "style"> {
  /** Visible label rendered above the field. */
  label?: string;
  /** Helper text rendered below the field (hidden when `error` is set). */
  helper?: string;
  /** Error message — replaces helper text and applies error styling. */
  error?: string;
  /** Additional style applied to the outer wrapper. */
  wrapperStyle?: ViewStyle;
}

/**
 * TextInput with label, helper text, and error state.
 *
 * Full ARIA wiring: `aria-invalid`, `aria-describedby` (linked via
 * `nativeID` on the hint text), and programmatic label association
 * via `nativeID` on the TextInput.
 */
export function Input({
  label,
  helper,
  error,
  wrapperStyle,
  accessibilityLabel,
  ...rest
}: InputProps) {
  const theme = useSharedUITheme();
  const reactId = useId();
  const inputId = `input-${reactId}`;
  const hintId = `hint-${reactId}`;
  const hasHint = Boolean(error || helper);

  const inputStyle: TextStyle = {
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: error ? colors.danger.base : theme.surface.border,
    backgroundColor: theme.surface.background,
    color: theme.surface.foreground,
  };

  const wrapper: ViewStyle = {
    gap: spacing.xs,
    ...wrapperStyle,
  };

  return (
    <View style={wrapper}>
      {label && (
        <Text variant="caption" weight="600" htmlFor={inputId}>
          {label}
        </Text>
      )}
      <TextInput
        nativeID={inputId}
        accessibilityLabel={accessibilityLabel ?? label}
        aria-invalid={Boolean(error)}
        aria-describedby={hasHint ? hintId : undefined}
        placeholderTextColor={theme.surface.mutedForeground}
        style={inputStyle}
        {...rest}
      />
      {hasHint && (
        <Text
          variant="caption"
          color={error ? colors.danger.base : undefined}
          muted={!error}
          nativeID={hintId}
        >
          {error ?? helper}
        </Text>
      )}
    </View>
  );
}
