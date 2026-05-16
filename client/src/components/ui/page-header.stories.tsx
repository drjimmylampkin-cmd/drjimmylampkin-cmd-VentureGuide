import type { Meta, StoryObj } from "@storybook/react";
import { Shield } from "lucide-react";
import { PageHeader } from "./page-header";
import { Button } from "./button";
import { Badge } from "./badge";

const meta: Meta<typeof PageHeader> = {
  title: "Patterns/PageHeader",
  component: PageHeader,
  tags: ["autodocs"],
  args: {
    title: "State Compliance Calendar",
    subtitle:
      "Know exactly what it costs to form and maintain your business in any US state.",
    align: "left",
  },
};

export default meta;
type Story = StoryObj<typeof PageHeader>;

export const Left: Story = {};

export const CenteredWithBadge: Story = {
  args: {
    align: "center",
    badge: (
      <Badge variant="secondary">
        <Shield className="h-3 w-3 mr-1" />
        Compliance &amp; Fees
      </Badge>
    ),
  },
};

export const WithActions: Story = {
  args: {
    actions: (
      <>
        <Button>Primary action</Button>
        <Button variant="outline">Secondary</Button>
      </>
    ),
  },
};
