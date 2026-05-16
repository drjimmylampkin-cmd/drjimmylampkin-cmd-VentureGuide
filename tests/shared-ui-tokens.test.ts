import { describe, expect, it } from "vitest";
import {
  spacing,
  radius,
  iconSize,
  colors,
  typography,
} from "../packages/shared-ui/src/tokens";
import { brandColors } from "../shared/design-tokens";

describe("shared-ui tokens", () => {
  it("converts rem-based spacing tokens to numeric pixel values", () => {
    expect(spacing.xs).toBe(4);
    expect(spacing.sm).toBe(8);
    expect(spacing.md).toBe(16);
    expect(spacing.lg).toBe(24);
    expect(spacing.xl).toBe(32);
  });

  it("converts radii to numeric pixel values matching the CSS scale", () => {
    expect(radius.sm).toBe(8);
    expect(radius.md).toBe(12);
    expect(radius.lg).toBe(16);
    expect(radius.full).toBe(9999);
  });

  it("converts icon-size tokens to numeric pixel values", () => {
    expect(iconSize.sm).toBe(12);
    expect(iconSize.md).toBe(16);
    expect(iconSize.lg).toBe(20);
    expect(iconSize.xl).toBe(24);
  });

  it("re-exports the canonical brand palette", () => {
    expect(colors.brand[600]).toBe(brandColors[600]);
    expect(colors.brand[600]).toBe("#0284c7");
  });

  it("exposes typography variants that match RN style shapes", () => {
    expect(typography.body).toMatchObject({
      fontSize: 14,
      lineHeight: 20,
    });
    expect(typography.heading.fontWeight).toBe("700");
  });
});
