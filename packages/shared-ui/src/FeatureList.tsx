import React from "react";
import { View, type ViewStyle } from "react-native";
import { Text } from "./Text";
import { spacing, radius, colors } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface FeatureItem {
  /** Stable React key. */
  key: string;
  label: string;
  description?: string;
  included: boolean;
  /** Custom indicator element. Falls back to a colored dot. */
  indicator?: React.ReactElement;
}

export interface FeatureListProps {
  items: FeatureItem[];
}

/**
 * Checkmark / x comparison rows with optional custom indicator slots.
 *
 * Renders an accessible list (`accessibilityRole="list"`) of feature
 * rows. Each row defaults to a colored dot indicator sourced from the
 * design-token palette (`colors.success.base` / `colors.danger.base`).
 */
export function FeatureList({ items }: FeatureListProps) {
  const theme = useSharedUITheme();

  if (items.length === 0) return null;

  const row: ViewStyle = {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.surface.background,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: theme.surface.border,
  };

  const dot = (included: boolean): ViewStyle => ({
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: included ? colors.success.base : colors.danger.base,
    marginRight: spacing.sm,
  });

  const textWrapWithIndicator: ViewStyle = {
    flex: 1,
    marginLeft: spacing.sm,
  };

  const textWrapDefault: ViewStyle = {
    flex: 1,
  };

  return (
    <View accessibilityRole="list">
      {items.map((item) => (
        <View key={item.key} style={row} role="listitem">
          {item.indicator ?? <View style={dot(item.included)} />}
          <View style={item.indicator ? textWrapWithIndicator : textWrapDefault}>
            <Text variant="body" weight="600">
              {item.label}
            </Text>
            {item.description && (
              <Text variant="caption" muted>
                {item.description}
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}
