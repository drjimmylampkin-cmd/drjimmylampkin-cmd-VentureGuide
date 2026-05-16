import type { Meta, StoryObj } from "@storybook/react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card";
import { Button } from "./button";

const meta: Meta<typeof Card> = {
  title: "UI/Card",
  component: Card,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "elevated", "bordered", "featured", "ghost"],
    },
  },
  args: { variant: "default" },
};

export default meta;
type Story = StoryObj<typeof Card>;

const Body = () => (
  <>
    <CardHeader>
      <CardTitle>Compliance Calendar</CardTitle>
      <CardDescription>
        Annual report due dates and franchise tax windows for all 50 states.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <p className="text-sm text-muted-foreground">
        Pick a state to see the next filing deadline and the associated fee.
      </p>
    </CardContent>
    <CardFooter>
      <Button>View calendar</Button>
    </CardFooter>
  </>
);

export const Default: Story = {
  render: (args) => (
    <Card {...args} className="w-[400px]">
      <Body />
    </Card>
  ),
};

export const Variants: Story = {
  render: () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
      {(["default", "elevated", "bordered", "featured", "ghost"] as const).map(
        (variant) => (
          <Card key={variant} variant={variant}>
            <CardHeader>
              <CardTitle className="capitalize">{variant}</CardTitle>
              <CardDescription>variant="{variant}"</CardDescription>
            </CardHeader>
          </Card>
        ),
      )}
    </div>
  ),
};
