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
  children?: React.ReactNode;
}

export function QuickLinkGrid({
  items,
  onPress,
  columns = 2,
}: QuickLinkGridProps) {
  const theme = useSharedUITheme();

  const grid: ViewStyle = {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  };

  const cardBase: ViewStyle = {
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
