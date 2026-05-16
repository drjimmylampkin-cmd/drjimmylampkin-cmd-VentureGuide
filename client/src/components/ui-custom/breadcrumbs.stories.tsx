import type { Meta, StoryObj } from "@storybook/react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { Breadcrumbs } from "./breadcrumbs";

const meta: Meta<typeof Breadcrumbs> = {
  title: "Patterns/Breadcrumbs",
  component: Breadcrumbs,
  tags: ["autodocs"],
  decorators: [
    (Story) => {
      const { hook } = memoryLocation({ path: "/compliance" });
      return (
        <Router hook={hook}>
          <Story />
        </Router>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof Breadcrumbs>;

export const Single: Story = {
  args: { items: [{ label: "Compliance" }] },
};

export const TwoLevel: Story = {
  args: {
    items: [
      { label: "Compliance", href: "/compliance" },
      { label: "Delaware" },
    ],
  },
};

export const DeepNested: Story = {
  args: {
    items: [
      { label: "Documents", href: "/documents" },
      { label: "Formation", href: "/documents" },
      { label: "Operating Agreement" },
    ],
  },
};

export const WithoutHome: Story = {
  args: {
    includeHome: false,
    items: [
      { label: "Compliance", href: "/compliance" },
      { label: "Delaware" },
    ],
  },
};
