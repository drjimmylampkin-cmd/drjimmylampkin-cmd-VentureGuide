import type { Meta, StoryObj } from "@storybook/react";
import {
  Check,
  AlertTriangle,
  ChevronRight,
  Building2,
} from "lucide-react";
import { Icon } from "./Icon";
import { Stack } from "./Stack";
import { SharedUIThemeProvider } from "./Theme";
import { colors } from "./tokens";

const meta: Meta<typeof Icon> = {
  title: "Shared UI/Icon",
  component: Icon,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <SharedUIThemeProvider scheme="light">
        <Story />
      </SharedUIThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Icon>;

export const Default: Story = {
  args: {
    size: "md",
    children: <Check />,
    label: "Verified",
  },
};

export const Sizes: Story = {
  render: () => (
    <Stack axis="row" space="md" align="center">
      <Icon size="sm" label="sm">
        <Check />
      </Icon>
      <Icon size="md" label="md">
        <Check />
      </Icon>
      <Icon size="lg" label="lg">
        <Check />
      </Icon>
      <Icon size="xl" label="xl">
        <Check />
      </Icon>
    </Stack>
  ),
};

export const Colors: Story = {
  render: () => (
    <Stack axis="row" space="md">
      <Icon size="lg" color={colors.success.base} label="success">
        <Check />
      </Icon>
      <Icon size="lg" color={colors.warning.base} label="warning">
        <AlertTriangle />
      </Icon>
      <Icon size="lg" color={colors.info.base} label="info">
        <Building2 />
      </Icon>
      <Icon size="lg" color={colors.danger.base} label="danger">
        <ChevronRight />
      </Icon>
    </Stack>
  ),
};

export const Decorative: Story = {
  render: () => (
    <Icon size="md">
      <Check />
    </Icon>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Without a `label`, the icon is treated as decorative and hidden from screen readers.",
      },
    },
  },
};
