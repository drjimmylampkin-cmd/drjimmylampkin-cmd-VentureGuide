import { test, expect } from "@playwright/test";

/**
 * Auth critical-flow E2E.
 *
 * Runs against a live dev server (the playwright config boots
 * `npm run dev:client`). Uses a unique username per test run so reruns
 * don't collide with prior data.
 *
 * The web client is the only thing under test here — the server route
 * tests in tests/auth-routes.test.ts cover the API contract.
 */
function uniqueSuffix(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

test.describe("registration form", () => {
  test("client-side validation rejects an obviously bad payload", async ({ page }) => {
    await page.goto("/register");
    // Empty submit — Zod surfaces inline errors.
    await page.getByTestId("button-register-submit").click();
    await expect(
      page.getByText(/Username must be at least 3 characters/i),
    ).toBeVisible();
    await expect(page.getByText(/Enter a valid email address/i)).toBeVisible();
    await expect(
      page.getByText(/Password must be at least 8 characters/i),
    ).toBeVisible();

    // Mismatched passwords.
    await page.getByTestId("input-register-username").fill(`u_${uniqueSuffix()}`);
    await page.getByTestId("input-register-email").fill("alice@example.com");
    await page.getByTestId("input-register-password").fill("Strong123");
    await page.getByTestId("input-register-confirm-password").fill("Different1");
    await page.getByTestId("button-register-submit").click();
    await expect(page.getByText(/Passwords do not match/i)).toBeVisible();
  });

  test("invalid username characters are blocked client-side", async ({ page }) => {
    await page.goto("/register");
    await page.getByTestId("input-register-username").fill("bad username");
    await page.getByTestId("input-register-email").fill("a@b.io");
    await page.getByTestId("input-register-password").fill("Strong123");
    await page.getByTestId("input-register-confirm-password").fill("Strong123");
    await page.getByTestId("button-register-submit").click();
    await expect(
      page.getByText(/Letters, numbers, and underscores only/i),
    ).toBeVisible();
  });
});

test.describe("login form", () => {
  test("rejects empty submit", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("button-login-submit").click();
    await expect(page.getByText(/Username or email is required/i)).toBeVisible();
    await expect(page.getByText(/Password is required/i)).toBeVisible();
  });

  test("renders the forgot-password link", async ({ page }) => {
    await page.goto("/login");
    const link = page.getByRole("link", { name: /forgot password/i });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/forgot-password/);
  });
});
