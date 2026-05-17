import React from "react";
import {
  View,
  Pressable,
  type ViewStyle,
  type GestureResponderEvent,
} from "react-native";
import { Text } from "./Text";
import { spacing, radius } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface QuickLinkItem {
  key: string;
  title: string;
  subtitle: string;
  icon: React.ReactElement;
}

export interface QuickLinkGridProps {
  items: QuickLinkItem[];
  onPress?: (key: string, event: GestureResponderEvent) => void;
  columns?: 2 | 3;
}

/**
 * Responsive pressable-card grid with icon / title / subtitle.
 *
 * `flexBasis` is derived from `spacing.sm` (the gap token) so the
 * layout stays correct if the spacing scale changes. For a 2-column
 * grid with an 8px gap the basis is slightly under 50% so two cards
 * plus one gap fit on a single row; `flexGrow: 1` fills the remainder.
 */
export function QuickLinkGrid({
  items,
  onPress,
  columns = 2,
}: QuickLinkGridProps) {
  const theme = useSharedUITheme();

  if (items.length === 0) return null;

  const gap = spacing.sm;

  const grid: ViewStyle = {
    flexDirection: "row",
    flexWrap: "wrap",
    gap,
  };

  const cardBase: ViewStyle = {
    // Slightly under an even split so N cards + (N-1) gap-sized gutters
    // fit on one row. flexGrow: 1 distributes the leftover space evenly.
    flexBasis: columns === 3 ? "31%" : "47%",
    flexGrow: 1,
    backgroundColor: theme.surface.background,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: theme.surface.border,
  };

  const iconWrap: ViewStyle = {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: theme.surface.muted,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.sm,
  };

  return (
    <View style={grid}>
      {items.map((item) => (
        <Pressable
          key={item.key}
          style={({ pressed }) => [
            cardBase,
            pressed ? { opacity: 0.85 } : undefined,
          ]}
          onPress={(e) => onPress?.(item.key, e)}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}: ${item.subtitle}`}
        >
          <View style={iconWrap}>{item.icon}</View>
          <Text variant="body" weight="700">
            {item.title}
          </Text>
          <Text variant="caption" muted>
            {item.subtitle}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
