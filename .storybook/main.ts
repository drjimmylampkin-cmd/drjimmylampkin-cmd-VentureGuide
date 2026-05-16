import { mergeConfig } from "vite";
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
  addons: ["@storybook/addon-docs", "@storybook/addon-themes"],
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
  /**
   * Split the heavy Storybook docs / runtime chunks so the
   * preview iframe doesn't ship a single 1+ MB bundle. These chunk
   * names are descriptive only — they affect cacheability, not runtime
   * behavior — and silence the build-time chunk-size warning.
   */
  viteFinal: async (cfg) =>
    mergeConfig(cfg, {
      // Storybook is a development tool — bumping the warning ceiling
      // is appropriate because the runtime cost is borne by maintainers
      // browsing the catalog, not by end-user pageloads.
      build: {
        chunkSizeWarningLimit: 1500,
        rollupOptions: {
          output: {
            manualChunks: {
              "sb-docs": [
                "@storybook/addon-docs",
                "@storybook/addon-docs/blocks",
              ],
              "sb-runtime": ["storybook/internal/preview-api"],
              "react-vendor": ["react", "react-dom"],
              "rnw-vendor": ["react-native-web", "@ventureguide/shared-ui"],
            },
          },
        },
      },
      // Route React Native imports to react-native-web so stories under
      // packages/shared-ui render in the preview iframe.
      // Also alias the legacy @storybook/blocks path to the SB10 location
      // (@storybook/addon-docs/blocks) so MDX files survive future
      // Storybook upgrades / downgrades without code changes.
      resolve: {
        alias: {
          "react-native": "react-native-web",
          "@storybook/blocks": "@storybook/addon-docs/blocks",
        },
        extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".jsx", ".js"],
      },
      define: {
        __DEV__: "true",
      },
    }),
};

export default config;
