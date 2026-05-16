import React from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Stack } from "./Stack";
import { Icon } from "./Icon";
import { colors, radius, spacing } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface FeatureItem {
  id: string;
  /** Headline label for the feature row. */
  label: string;
  /** Secondary line — typically a comparison or detail. */
  detail?: string;
  /**
   * Whether the platform supports this feature. Drives the indicator
   * icon: success when true, danger when false.
   */
  supported: boolean;
}

export interface FeatureListProps {
  items: FeatureItem[];
  /** Renders the success indicator. Defaults to a green dot. */
  positiveIndicator?: React.ReactNode;
  /** Renders the unsupported indicator. Defaults to a red dot. */
  negativeIndicator?: React.ReactNode;
}

function Dot({ color }: { color: string }) {
  return (
    <View
      style={{
        width: 14,
        height: 14,
        borderRadius: radius.full,
        backgroundColor: color,
      }}
    />
  );
}

export function FeatureList({
  items,
  positiveIndicator,
  negativeIndicator,
}: FeatureListProps) {
  const theme = useSharedUITheme();
  return (
    <Stack space="sm">
      {items.map((item) => (
        <View
          key={item.id}
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: theme.surface.muted,
          }}
        >
          <View style={{ paddingTop: 3 }}>
            <Icon
              size="md"
              label={item.supported ? "Supported" : "Not supported"}
            >
              {item.supported
                ? (positiveIndicator ?? <Dot color={colors.success.base} />)
                : (negativeIndicator ?? <Dot color={colors.danger.base} />)}
            </Icon>
          </View>
          <Stack space="xs" style={{ flex: 1 }}>
            <Text weight="600">{item.label}</Text>
            {item.detail && (
              <Text variant="caption" muted>
                {item.detail}
              </Text>
            )}
          </Stack>
        </View>
      ))}
    </Stack>
  );
}
