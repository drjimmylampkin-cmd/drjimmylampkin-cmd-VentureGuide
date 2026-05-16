import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./Button";
import { Stack } from "./Stack";
import { SharedUIThemeProvider } from "./Theme";

const meta: Meta<typeof Button> = {
  title: "Shared UI/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "secondary", "ghost", "danger"],
    },
    size: { control: "select", options: ["sm", "md", "lg"] },
  },
  args: {
    children: "Submit",
    variant: "primary",
    size: "md",
  },
  decorators: [
    (Story) => (
      <SharedUIThemeProvider scheme="light">
        <Story />
      </SharedUIThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <Stack axis="row" space="sm">
      <Button variant="primary">Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="danger">Danger</Button>
    </Stack>
  ),
};

export const Sizes: Story = {
  render: () => (
    <Stack axis="row" space="sm" align="center">
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
      <Button size="lg">Large</Button>
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack space="sm">
      <Button>Normal</Button>
      <Button loading>Loading</Button>
      <Button disabled>Disabled</Button>
      <Button fullWidth>Full width</Button>
    </Stack>
  ),
};
