import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/setup.ts"],
    clearMocks: true,
    restoreMocks: true,
    environmentMatchGlobs: [
      // Tests that render React via react-native-web need a DOM.
      ["tests/shared-ui-rnw.test.tsx", "jsdom"],
      ["tests/use-sse.test.tsx", "jsdom"],
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "client", "src"),
      "@shared": path.resolve(__dirname, "shared"),
      // Route React Native imports to react-native-web so the same
      // shared-ui JSX renders under JSDOM during tests.
      "react-native": "react-native-web",
    },
    extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".jsx", ".js"],
  },
  define: {
    __DEV__: "true",
  },
});
