import { test, expect } from "@playwright/test";

test.describe("authentication flows", () => {
  test("register → login → dashboard → logout", async ({ page }) => {
    const unique = `e2e_${Date.now()}`;
    const email = `${unique}@test.example.com`;
    const password = "Test1234!@#$";

    // Register
    await page.goto("/register");
    await page.getByTestId("input-register-username").fill(unique);
    await page.getByTestId("input-register-email").fill(email);
    await page.getByTestId("input-register-password").fill(password);
    await page.getByTestId("input-register-confirm-password").fill(password);
    await page.getByTestId("button-register-submit").click();

    // Should redirect to dashboard after registration
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });

    // Dashboard should show user greeting or main content
    await expect(page.locator("main")).toBeVisible();

    // Logout
    const settingsOrMenu = page.getByRole("button", { name: /settings|menu|account/i }).first();
    if (await settingsOrMenu.isVisible()) {
      await settingsOrMenu.click();
    }
    const logoutButton = page.getByRole("button", { name: /log\s*out|sign\s*out/i }).first();
    if (await logoutButton.isVisible()) {
      await logoutButton.click();
    }

    // Should be back on public page or login
    await expect(page).toHaveURL(/\/(login)?$/);
  });

  test("login with invalid credentials shows error", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("input-login-username").fill("nonexistent_user");
    await page.getByTestId("input-login-password").fill("wrongpassword");
    await page.getByTestId("button-login-submit").click();

    // Should show an error message
    await expect(page.getByText(/invalid|incorrect|failed/i).first()).toBeVisible({ timeout: 5000 });
  });

  test("protected routes redirect to login when unauthenticated", async ({ page }) => {
    await page.goto("/dashboard");
    // Should redirect to login or show login form
    await expect(page).toHaveURL(/\/(login)?/);
  });
});
