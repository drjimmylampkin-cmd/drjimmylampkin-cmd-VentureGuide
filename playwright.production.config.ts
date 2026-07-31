import { defineConfig, devices } from "@playwright/test";

/**
 * Production E2E configuration. Unlike playwright.config.ts (which drives the
 * Vite dev server), this exercises the built artifact — `dist/index.cjs` or an
 * already-running container/deployment at E2E_BASE_URL — so the evidence
 * belongs to the release image rather than to a dev-only server.
 */
const PORT = Number(process.env.E2E_PORT ?? 5000);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const useExistingServer = Boolean(process.env.E2E_BASE_URL);

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["production-critical.spec.ts"],
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [
        ["github"],
        [
          "html",
          { open: "never", outputFolder: "playwright-report-production" },
        ],
        ["json", { outputFile: "playwright-report-production/results.json" }],
      ]
    : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: useExistingServer
    ? undefined
    : {
        // The built bundle only; no tsx, no Vite middleware.
        command: `node dist/index.cjs`,
        env: {
          NODE_ENV: "production",
          PORT: String(PORT),
        },
        url: `${baseURL}/api/health`,
        reuseExistingServer: false,
        timeout: 180_000,
        stdout: "pipe",
        stderr: "pipe",
      },
});
