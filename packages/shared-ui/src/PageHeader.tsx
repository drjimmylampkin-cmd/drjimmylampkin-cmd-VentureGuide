import React from "react";
import { View, type ViewStyle } from "react-native";
import { Text } from "./Text";
import { spacing } from "./tokens";

/**
 * Cross-platform page header with badge / title / subtitle / actions slots.
 *
 * Note: the web app has its own `client/src/components/ui/page-header.tsx`
 * built on Tailwind. This shared-ui PageHeader targets mobile / RNW and
 * uses token-based spacing so both platforms stay in sync.
 */
export interface PageHeaderProps extends Omit<React.ComponentProps<typeof View>, "title"> {
  /** Primary heading text. */
  title: React.ReactNode;
  /** Subtitle rendered beneath the heading. */
  subtitle?: React.ReactNode;
  /** Badge or tag rendered above the title. */
  badge?: React.ReactNode;
  /** Right-aligned actions slot. */
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
  style,
  ...rest
}: PageHeaderProps) {
  const container: ViewStyle = {
    gap: spacing.xs,
  };

  const row: ViewStyle = {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  };

  const titleWrap: ViewStyle = { flex: 1 };

  return (
    <View style={[container, style]} {...rest}>
      {badge && <View>{badge}</View>}
      <View style={row}>
        <View style={titleWrap}>
          <Text variant="heading" heading>
            {title}
          </Text>
        </View>
        {actions && <View>{actions}</View>}
      </View>
      {subtitle && (
        <Text variant="body" muted>
          {subtitle}
        </Text>
      )}
    </View>
  );
}
