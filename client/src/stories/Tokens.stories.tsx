import type { Meta, StoryObj } from "@storybook/react";
import {
  brandColors,
  semanticColors,
  radii,
  spacing,
  iconSizes,
} from "../../../shared/design-tokens";

const meta: Meta = {
  title: "Foundations/Tokens",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Canonical design tokens from `shared/design-tokens.ts`. Mirrored in `client/src/index.css` and consumed by the cross-platform `@ventureguide/shared-ui` package.",
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const Swatch = ({ name, value }: { name: string; value: string }) => (
  <div className="flex items-center gap-3">
    <div
      className="w-10 h-10 rounded-md border border-slate-200 dark:border-slate-700"
      style={{ background: value }}
    />
    <div>
      <div className="font-medium">{name}</div>
      <code className="text-xs text-muted-foreground">{value}</code>
    </div>
  </div>
);

export const Brand: Story = {
  render: () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {Object.entries(brandColors).map(([shade, value]) => (
        <Swatch key={shade} name={`brand-${shade}`} value={value} />
      ))}
    </div>
  ),
};

export const Semantic: Story = {
  render: () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {Object.entries(semanticColors).flatMap(([tone, palette]) =>
        Object.entries(palette).map(([variant, value]) => (
          <Swatch key={`${tone}-${variant}`} name={`${tone}.${variant}`} value={value} />
        )),
      )}
    </div>
  ),
};

export const Radii: Story = {
  render: () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      {Object.entries(radii).map(([name, value]) => (
        <div key={name} className="flex flex-col items-center gap-2">
          <div
            className="w-20 h-20 bg-brand-500"
            style={{ borderRadius: value }}
          />
          <div className="text-sm">
            <code>{name}</code> — {value}
          </div>
        </div>
      ))}
    </div>
  ),
};

export const Spacing: Story = {
  render: () => (
    <div className="space-y-2">
      {Object.entries(spacing).map(([name, value]) => (
        <div key={name} className="flex items-center gap-3">
          <div className="w-16 text-sm">
            <code>{name}</code>
          </div>
          <div className="h-4 bg-brand-500" style={{ width: value }} />
          <code className="text-xs text-muted-foreground">{value}</code>
        </div>
      ))}
    </div>
  ),
};

export const Icons: Story = {
  render: () => (
    <div className="flex items-end gap-6">
      {Object.entries(iconSizes).map(([name, value]) => (
        <div key={name} className="flex flex-col items-center gap-2">
          <div
            className="bg-brand-500 rounded"
            style={{ width: value, height: value }}
          />
          <div className="text-sm">
            <code>{name}</code>
          </div>
          <code className="text-xs text-muted-foreground">{value}</code>
        </div>
      ))}
    </div>
  ),
};
