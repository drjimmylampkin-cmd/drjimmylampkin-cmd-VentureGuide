import React from "react";
import { View, type ViewStyle } from "react-native";
import { iconSize, type IconSizeKey } from "./tokens";
import { useSharedUITheme } from "./Theme";

export interface IconProps {
  /**
   * The icon element to render. Consumers bring their own icon library
   * (lucide-react on web, lucide-react-native or @expo/vector-icons on
   * native). The Icon wrapper handles sizing and accessible labeling so
   * usage stays consistent across platforms.
   *
   * @example
   *   <Icon size="md" label="Verified"><CheckIcon /></Icon>
   */
  children: React.ReactNode;
  size?: IconSizeKey | number;
  /** Color forwarded to the wrapping box; child icons typically inherit. */
  color?: string;
  /**
   * Accessible label. Without this, the icon is treated as decorative
   * and hidden from screen readers — pass a label whenever the icon
   * conveys meaning.
   */
  label?: string;
  style?: ViewStyle;
}

export function Icon({
  children,
  size = "md",
  color,
  label,
  style,
}: IconProps) {
  const theme = useSharedUITheme();
  const resolvedSize = typeof size === "number" ? size : iconSize[size];
  const resolvedColor = color ?? theme.surface.foreground;
  const isDecorative = !label;

  const baseStyle: ViewStyle = {
    width: resolvedSize,
    height: resolvedSize,
    alignItems: "center",
    justifyContent: "center",
  };

  return (
    <View
      style={[baseStyle, style]}
      accessibilityElementsHidden={isDecorative}
      importantForAccessibility={isDecorative ? "no-hide-descendants" : "yes"}
      accessibilityRole={isDecorative ? undefined : "image"}
      accessibilityLabel={label}
    >
      {React.isValidElement(children)
        ? React.cloneElement(
            children as React.ReactElement<{ size?: number; color?: string; width?: number; height?: number }>,
            { size: resolvedSize, color: resolvedColor, width: resolvedSize, height: resolvedSize },
          )
        : children}
    </View>
  );
}
