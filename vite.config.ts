import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { metaImagesPlugin } from "./vite-plugin-meta-images";

export default defineConfig({
  plugins: [
    react(),
    runtimeErrorOverlay(),
    tailwindcss(),
    metaImagesPlugin(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer(),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
      // Route React Native imports from @ventureguide/shared-ui to
      // react-native-web so the same JSX renders in the browser.
      "react-native": path.resolve(import.meta.dirname, "node_modules", "react-native-web"),
      // Resolve the local workspace package directly from source so the
      // web client works without npm workspaces being linked.
      "@ventureguide/shared-ui": path.resolve(import.meta.dirname, "packages", "shared-ui", "src"),
    },
    extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".web.jsx", ".web.js", ".jsx", ".js"],
  },
  define: {
    // react-native-web checks `__DEV__` at runtime.
    __DEV__: JSON.stringify(process.env.NODE_ENV !== "production"),
  },
  optimizeDeps: {
    include: ["react-native-web", "@ventureguide/shared-ui"],
  },
  css: {
    postcss: {
      plugins: [],
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": [
            "react",
            "react-dom",
            "wouter",
            "@tanstack/react-query",
          ],
          "ui-vendor": [
            "framer-motion",
            "lucide-react",
            "next-themes",
            "sonner",
          ],
          "radix-vendor": [
            "@radix-ui/react-accordion",
            "@radix-ui/react-alert-dialog",
            "@radix-ui/react-avatar",
            "@radix-ui/react-checkbox",
            "@radix-ui/react-dialog",
            "@radix-ui/react-dropdown-menu",
            "@radix-ui/react-popover",
            "@radix-ui/react-progress",
            "@radix-ui/react-select",
            "@radix-ui/react-tabs",
            "@radix-ui/react-toast",
            "@radix-ui/react-tooltip",
          ],
          "data-vendor": ["date-fns", "recharts", "d3-geo", "topojson-client"],
          "form-vendor": ["react-hook-form", "@hookform/resolvers/zod", "zod"],
          "rnw-vendor": ["react-native-web", "@ventureguide/shared-ui"],
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
