import type { Meta, StoryObj } from "@storybook/react";
import { Check, X } from "lucide-react";
import { FeatureList } from "./FeatureList";
import { SharedUIThemeProvider } from "./Theme";

const meta: Meta<typeof FeatureList> = {
  title: "Shared UI/FeatureList",
  component: FeatureList,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <SharedUIThemeProvider scheme="light">
        <div style={{ maxWidth: 480 }}>
          <Story />
        </div>
      </SharedUIThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof FeatureList>;

const items = [
  {
    id: "free",
    label: "Free formation",
    detail: "Competitors: $79+ filing fees on top of state fees",
    supported: true,
  },
  {
    id: "guide",
    label: "Step-by-step guidance",
    detail: "Competitors: upsells at every step",
    supported: true,
  },
  {
    id: "hidden",
    label: "Hidden recurring fees",
    detail: "Competitors: yes",
    supported: false,
  },
];

export const Default: Story = { args: { items } };

export const WithCustomIndicators: Story = {
  args: {
    items,
    positiveIndicator: <Check />,
    negativeIndicator: <X />,
  },
};
