import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config for VentureGuide E2E tests.
 *
 * Runs against a local dev server by default. Override the target with
 * E2E_BASE_URL (e.g. a staging URL) to point at a deployed environment.
 *
 * To run:
 *   npm run e2e            # headless against dev server
 *   npm run e2e:ui         # headed Playwright UI mode
 *   npm run e2e -- --grep auth
 */
const PORT = Number(process.env.E2E_PORT ?? 5000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const useExistingServer = !!process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: useExistingServer
    ? undefined
    : {
        command: `npm run dev:client -- --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
