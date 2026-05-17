import React from "react";
import { Box, type BoxProps } from "./Box";
import type { ViewStyle } from "react-native";

export type CardVariant = "default" | "elevated" | "bordered" | "featured" | "ghost";

export interface CardProps extends Omit<BoxProps, "background" | "bordered" | "rounded" | "p"> {
  variant?: CardVariant;
  children?: React.ReactNode;
}

export function Card({ variant = "default", style, ...rest }: CardProps) {
  const variantStyle: ViewStyle = (() => {
    switch (variant) {
      case "elevated":
        return {
          shadowColor: "#0f172a",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 3,
        };
      case "featured":
        return {
          shadowColor: "#0284c7",
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.15,
          shadowRadius: 16,
          elevation: 5,
        };
      case "ghost":
        return {};
      default:
        return {};
    }
  })();

  return (
    <Box
      background={variant === "ghost" ? "transparent" : "surface"}
      bordered={variant !== "elevated" && variant !== "featured" && variant !== "ghost"}
      rounded="xl"
      p={variant === "ghost" ? undefined : "lg"}
      style={[variantStyle, style]}
      {...rest}
    />
  );
}
