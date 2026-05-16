import React from "react";
import { Pressable, View, type ViewStyle } from "react-native";
import { Text } from "./Text";
import { Icon } from "./Icon";
import { Stack } from "./Stack";
import { colors, radius, spacing } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface QuickLink {
  /** Unique identifier — used as the React key and the test id. */
  id: string;
  title: string;
  subtitle?: string;
  /** Icon element. The Icon wrapper sizes and colors it for you. */
  icon?: React.ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
}

export interface QuickLinkGridProps {
  links: QuickLink[];
  /** Columns at the widest breakpoint. Defaults to 2. */
  columns?: 1 | 2 | 3;
  style?: ViewStyle;
}

export function QuickLinkGrid({
  links,
  columns = 2,
  style,
}: QuickLinkGridProps) {
  const theme = useSharedUITheme();
  const flexBasis = `${100 / columns}%` as const;

  return (
    <View
      style={[
        {
          flexDirection: "row",
          flexWrap: "wrap",
          gap: spacing.sm,
        },
        style,
      ]}
    >
      {links.map((link) => (
        <Pressable
          key={link.id}
          accessibilityRole="button"
          accessibilityLabel={link.accessibilityLabel ?? link.title}
          onPress={link.onPress}
          style={({ pressed }) => ({
            // Subtract gap so wrapping math works in both Web & Native.
            flexBasis: `calc(${flexBasis} - ${spacing.sm}px)` as unknown as number,
            // RN doesn't understand calc(); use a min-width fallback that
            // produces visually equivalent two-column behaviour.
            minWidth: 140,
            flexGrow: 1,
            padding: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: theme.surface.border,
            backgroundColor: pressed ? theme.surface.muted : theme.surface.background,
          })}
        >
          <Stack space="xs">
            {link.icon && (
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.md,
                  backgroundColor: colors.brand[50],
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon size="md" color={colors.brand[600]}>
                  {link.icon}
                </Icon>
              </View>
            )}
            <Text weight="600">{link.title}</Text>
            {link.subtitle && (
              <Text variant="caption" muted>
                {link.subtitle}
              </Text>
            )}
          </Stack>
        </Pressable>
      ))}
    </View>
  );
}
