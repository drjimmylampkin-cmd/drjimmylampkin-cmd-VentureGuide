import React from "react";
import { View, type ViewStyle, type ViewProps } from "react-native";
import { iconSize, type IconSizeKey } from "./tokens";

export interface IconProps {
  /** The icon element to render (e.g. a lucide-react or @expo/vector-icons component). */
  icon: React.ReactElement;
  /** Token-based size. */
  size?: IconSizeKey;
  /** Accessible label. When omitted the icon is treated as decorative (hidden from AT). */
  label?: string;
  /** Test selector forwarded to the wrapper View. */
  testID?: ViewProps["testID"];
}

/**
 * Token-based icon sizing wrapper.
 *
 * Wraps any consumer-provided icon element (lucide-react on web,
 * lucide-react-native or @expo/vector-icons on mobile) and applies a
 * consistent size from the design-token scale. Decorative by default;
 * pass `label` to expose the icon to assistive technology.
 *
 * **Implementation note:** `cloneElement` injects `size`, `width`, and
 * `height` props. The `Record<string, unknown>` cast is intentional —
 * the wrapper is icon-library-agnostic and cannot know the concrete
 * prop types of every possible icon element. Unknown props are silently
 * ignored by React on DOM elements.
 */
export function Icon({ icon, size = "md", label, testID }: IconProps) {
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
      testID={testID}
    >
      {React.cloneElement(icon, { size: px, width: px, height: px } as Record<string, unknown>)}
    </View>
  );
}
