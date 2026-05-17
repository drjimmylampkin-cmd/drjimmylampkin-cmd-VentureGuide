import React from "react";
import { View, type ViewStyle } from "react-native";
import { iconSize, type IconSizeKey } from "./tokens";

export interface IconProps {
  /** The icon element to render (e.g. a lucide-react or @expo/vector-icons component). */
  icon: React.ReactElement;
  /** Token-based size. */
  size?: IconSizeKey;
  /** Accessible label. When omitted the icon is treated as decorative (hidden from AT). */
  label?: string;
  children?: React.ReactNode;
}

export function Icon({ icon, size = "md", label }: IconProps) {
  const px = iconSize[size];
  const wrapper: ViewStyle = {
    width: px,
    height: px,
    alignItems: "center",
    justifyContent: "center",
  };

  return (
    <View
      style={wrapper}
      accessibilityRole={label ? "image" : "none"}
      accessibilityLabel={label}
      aria-hidden={!label}
    >
      {React.cloneElement(icon, { size: px, width: px, height: px } as Record<string, unknown>)}
    </View>
  );
}
