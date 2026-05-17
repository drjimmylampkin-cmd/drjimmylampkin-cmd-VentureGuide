import React from "react";
import { Box, type BoxProps } from "./Box";
import type { SpacingKey } from "./tokens";

export interface StackProps extends Omit<BoxProps, "direction" | "gap"> {
  /** Spacing between children. Defaults to `md`. */
  space?: SpacingKey;
  /** Layout axis. Defaults to vertical (`column`). */
  axis?: "row" | "column";
  /** Cross-axis alignment. */
  align?: "start" | "center" | "end" | "stretch";
  /** Main-axis distribution. */
  justify?: "start" | "center" | "end" | "between" | "around";
  children?: React.ReactNode;
}

const ALIGN: Record<NonNullable<StackProps["align"]>, BoxProps["style"]> = {
  start: { alignItems: "flex-start" },
  center: { alignItems: "center" },
  end: { alignItems: "flex-end" },
  stretch: { alignItems: "stretch" },
};

const JUSTIFY: Record<NonNullable<StackProps["justify"]>, BoxProps["style"]> = {
  start: { justifyContent: "flex-start" },
  center: { justifyContent: "center" },
  end: { justifyContent: "flex-end" },
  between: { justifyContent: "space-between" },
  around: { justifyContent: "space-around" },
};

export function Stack({
  space = "md",
  axis = "column",
  align,
  justify,
  style,
  ...rest
}: StackProps) {
  return (
    <Box
      direction={axis}
      gap={space}
      style={[
        align ? ALIGN[align] : undefined,
        justify ? JUSTIFY[justify] : undefined,
        style,
      ]}
      {...rest}
    />
  );
}
