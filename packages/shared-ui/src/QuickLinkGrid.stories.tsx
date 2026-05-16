import type { Meta, StoryObj } from "@storybook/react";
import { CheckSquare, FileText, Shield, Briefcase } from "lucide-react";
import { QuickLinkGrid } from "./QuickLinkGrid";
import { SharedUIThemeProvider } from "./Theme";

const meta: Meta<typeof QuickLinkGrid> = {
  title: "Shared UI/QuickLinkGrid",
  component: QuickLinkGrid,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <SharedUIThemeProvider scheme="light">
        <div style={{ maxWidth: 640 }}>
          <Story />
        </div>
      </SharedUIThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof QuickLinkGrid>;

const links = [
  {
    id: "checklist",
    title: "Checklist",
    subtitle: "Your next business tasks",
    icon: <CheckSquare />,
    onPress: () => undefined,
  },
  {
    id: "compliance",
    title: "Compliance",
    subtitle: "Filing and tax basics",
    icon: <Shield />,
    onPress: () => undefined,
  },
  {
    id: "documents",
    title: "Documents",
    subtitle: "Generate business docs",
    icon: <FileText />,
    onPress: () => undefined,
  },
  {
    id: "partners",
    title: "Partners",
    subtitle: "Trusted tools and services",
    icon: <Briefcase />,
    onPress: () => undefined,
  },
];

export const TwoColumn: Story = { args: { links, columns: 2 } };
export const ThreeColumn: Story = { args: { links, columns: 3 } };
export const SingleColumn: Story = { args: { links: links.slice(0, 2), columns: 1 } };
