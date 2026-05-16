import React, { useId } from "react";
import {
  TextInput,
  type TextInputProps,
  type ViewStyle,
  type TextStyle,
  View,
} from "react-native";
import { Text } from "./Text";
import { Stack } from "./Stack";
import { colors, radius, spacing } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface InputProps extends Omit<TextInputProps, "style"> {
  /** Field label rendered above the input. */
  label?: string;
  /** Helper text rendered below the input. Hidden when `error` is set. */
  helper?: string;
  /** Error message. Triggers the destructive border and helper color. */
  error?: string;
  /** Required indicator next to the label. */
  required?: boolean;
  /** Identifier; auto-generated when omitted. */
  id?: string;
  /** Wrapper style applied to the outer container. */
  containerStyle?: ViewStyle;
  /** Style applied to the underlying TextInput. */
  inputStyle?: TextStyle;
}

export function Input({
  label,
  helper,
  error,
  required,
  id,
  containerStyle,
  inputStyle,
  editable = true,
  accessibilityLabel,
  ...rest
}: InputProps) {
  const theme = useSharedUITheme();
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;

  const borderColor = error
    ? colors.danger.base
    : theme.surface.border;

  return (
    <Stack space="xs" style={containerStyle}>
      {label && (
        <Text variant="caption" weight="600">
          {label}
          {required && (
            <Text color={colors.danger.base} weight="600">
              {" *"}
            </Text>
          )}
        </Text>
      )}
      <View
        style={{
          borderWidth: 1,
          borderColor,
          borderRadius: radius.md,
          backgroundColor: editable ? theme.surface.background : theme.surface.muted,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
        }}
      >
        <TextInput
          editable={editable}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityHint={error ?? helper}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : helper ? helpId : undefined}
          placeholderTextColor={theme.surface.mutedForeground}
          style={[
            {
              color: theme.surface.foreground,
              fontSize: 14,
              lineHeight: 20,
              minHeight: 24,
              paddingVertical: spacing.xs,
            },
            inputStyle,
          ]}
          {...rest}
        />
      </View>
      {error ? (
        <Text variant="caption" color={colors.danger.base} nativeID={errorId}>
          {error}
        </Text>
      ) : helper ? (
        <Text variant="caption" muted nativeID={helpId}>
          {helper}
        </Text>
      ) : null}
    </Stack>
  );
}
