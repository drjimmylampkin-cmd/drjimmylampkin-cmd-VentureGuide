import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "./Input";
import { Stack } from "./Stack";
import { SharedUIThemeProvider } from "./Theme";

const meta: Meta<typeof Input> = {
  title: "Shared UI/Input",
  component: Input,
  tags: ["autodocs"],
  args: { label: "Business name", placeholder: "Acme LLC" },
  decorators: [
    (Story) => (
      <SharedUIThemeProvider scheme="light">
        <div style={{ maxWidth: 360 }}>
          <Story />
        </div>
      </SharedUIThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Input>;

export const Default: Story = {};

export const WithHelper: Story = {
  args: { helper: "Use the legal name you'll register with the state." },
};

export const Required: Story = {
  args: { required: true, helper: "Required to continue." },
};

export const WithError: Story = {
  args: { error: "Pick a name without prohibited words." },
};

export const Disabled: Story = {
  args: { editable: false, value: "Read only" },
};

export const Stacked: Story = {
  render: () => (
    <Stack space="md">
      <Input label="Business name" required placeholder="Acme LLC" />
      <Input
        label="Industry"
        placeholder="Construction"
        helper="Used to pick a NAICS code."
      />
      <Input
        label="EIN"
        placeholder="00-0000000"
        error="Invalid EIN format."
      />
    </Stack>
  ),
};
