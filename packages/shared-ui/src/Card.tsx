import React from "react";
import { Box, type BoxProps } from "./Box";
import type { ViewStyle } from "react-native";

export type CardVariant = "default" | "elevated" | "bordered";

export interface CardProps extends Omit<BoxProps, "background" | "bordered" | "rounded" | "p"> {
  variant?: CardVariant;
  children?: React.ReactNode;
}

export function Card({ variant = "default", style, ...rest }: CardProps) {
  const elevated: ViewStyle =
    variant === "elevated"
      ? {
          shadowColor: "#0f172a",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 3,
        }
      : {};
  return (
    <Box
      background="surface"
      bordered={variant !== "elevated"}
      rounded="xl"
      p="lg"
      style={[elevated, style]}
      {...rest}
    />
  );
}
