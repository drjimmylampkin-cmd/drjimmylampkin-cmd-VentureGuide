import type { StorybookConfig } from "@storybook/react-vite";

/**
 * Storybook config for VentureGuide. Catalogs every shadcn/ui primitive,
 * domain compositions in client/src/components/ui-custom, and the
 * cross-platform @ventureguide/shared-ui package.
 *
 * Stories live alongside the code they document under *.stories.tsx.
 * Run with `npm run storybook` (port 6006).
 */
const config: StorybookConfig = {
  stories: [
    "../client/src/stories/**/*.mdx",
    "../client/src/stories/**/*.stories.@(ts|tsx)",
    "../client/src/components/**/*.stories.@(ts|tsx)",
    "../packages/shared-ui/src/**/*.stories.@(ts|tsx)",
  ],
  addons: [
    "@storybook/addon-docs",
    "@storybook/addon-themes",
  ],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  typescript: {
    reactDocgen: "react-docgen-typescript",
  },
  docs: {
    autodocs: "tag",
  },
};

export default config;
