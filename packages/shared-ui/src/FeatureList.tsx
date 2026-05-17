import React from "react";
import { View, type ViewStyle } from "react-native";
import { Text } from "./Text";
import { spacing, radius } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface FeatureItem {
  label: string;
  description?: string;
  included: boolean;
  /** Custom indicator element. Falls back to a colored dot. */
  indicator?: React.ReactElement;
}

export interface FeatureListProps {
  items: FeatureItem[];
  children?: React.ReactNode;
}

export function FeatureList({ items }: FeatureListProps) {
  const theme = useSharedUITheme();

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
    backgroundColor: included ? "#10b981" : "#ef4444",
    marginRight: spacing.sm,
  });

  return (
    <View>
      {items.map((item, i) => (
        <View key={i} style={row}>
          {item.indicator ?? <View style={dot(item.included)} />}
          <View style={{ flex: 1, marginLeft: item.indicator ? spacing.sm : 0 }}>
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
