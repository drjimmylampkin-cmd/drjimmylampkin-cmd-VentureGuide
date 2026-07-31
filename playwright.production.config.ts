import { defineConfig, devices } from "@playwright/test";

/**
 * Production E2E configuration. Unlike playwright.config.ts (which drives the
 * Vite dev server), this exercises the built artifact — `dist/index.cjs` or an
 * already-running container/deployment at E2E_BASE_URL — so the evidence
 * belongs to the release image rather than to a dev-only server.
 */
const PORT = Number(process.env.E2E_PORT ?? 5000);
// Secure session cookies are only stored over TLS, so the local harness talks
// to the app through its own terminator rather than to the HTTP port.
const TLS_PORT = Number(process.env.E2E_TLS_PORT ?? 5443);
const baseURL = process.env.E2E_BASE_URL ?? `https://127.0.0.1:${TLS_PORT}`;
const useExistingServer = Boolean(process.env.E2E_BASE_URL);

// Registration fails closed without an email delivery endpoint, so the suite
// runs its own local sink rather than relying on a shared external webhook.
const emailSinkPort = Number(process.env.E2E_EMAIL_SINK_PORT ?? 5099);
const emailSinkUrl = `http://127.0.0.1:${emailSinkPort}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: ["production-critical.spec.ts"],
  globalSetup: "./e2e/production-global-setup.ts",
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
    ignoreHTTPSErrors: !useExistingServer,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: useExistingServer
    ? undefined
    : [
        {
          command: `npx tsx e2e/email-delivery-sink.ts`,
          env: { E2E_EMAIL_SINK_PORT: String(emailSinkPort) },
          url: `${emailSinkUrl}/health`,
          reuseExistingServer: false,
          timeout: 60_000,
          stdout: "pipe",
          stderr: "pipe",
        },
        {
          // The built bundle only; no tsx, no Vite middleware.
          command: `node dist/index.cjs`,
          env: {
            NODE_ENV: "production",
            PORT: String(PORT),
            // The suite forwards X-Forwarded-Proto for the Secure session
            // cookie, so the server must trust exactly one proxy hop.
            TRUST_PROXY: process.env.TRUST_PROXY ?? "1",
            ALLOWED_ORIGINS: `${baseURL},http://127.0.0.1:${PORT}`,
            EMAIL_DELIVERY_WEBHOOK_URL:
              process.env.EMAIL_DELIVERY_WEBHOOK_URL?.trim() ||
              `${emailSinkUrl}/email`,
            PASSWORD_RESET_WEBHOOK_URL:
              process.env.PASSWORD_RESET_WEBHOOK_URL?.trim() ||
              `${emailSinkUrl}/password-reset`,
          },
          url: `http://127.0.0.1:${PORT}/api/health`,
          reuseExistingServer: false,
          timeout: 180_000,
          stdout: "pipe",
          stderr: "pipe",
        },
        {
          command: `npx tsx e2e/https-terminator.ts`,
          env: { E2E_TLS_PORT: String(TLS_PORT), E2E_PORT: String(PORT) },
          url: `${baseURL}/api/health`,
          ignoreHTTPSErrors: true,
          reuseExistingServer: false,
          timeout: 60_000,
          stdout: "pipe",
          stderr: "pipe",
        },
      ],
});
