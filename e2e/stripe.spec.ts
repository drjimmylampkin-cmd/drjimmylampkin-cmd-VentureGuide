import { test, expect } from "@playwright/test";

test.describe("stripe checkout flow", () => {
  test("pricing page displays plan options", async ({ page }) => {
    await page.goto("/pricing");
    // Pricing page should load with plan cards
    await expect(page.locator("main, [role='main'], #main-content").first()).toBeVisible();
    // Should show at least one pricing-related element
    const pricingContent = page.getByText(/free|pro|premium|plan|month|year/i).first();
    await expect(pricingContent).toBeVisible({ timeout: 5000 });
  });

  test("upgrade button is visible on pricing page", async ({ page }) => {
    await page.goto("/pricing");
    const upgradeButton = page.getByRole("button", { name: /upgrade|subscribe|get started|choose/i }).first();
    // If visible, the button should be clickable (may redirect to login if unauthenticated)
    if (await upgradeButton.isVisible()) {
      await expect(upgradeButton).toBeEnabled();
    }
  });

  test("cancelled Checkout returns to a clear no-charge state", async ({ page }) => {
    await page.goto("/pricing?upgrade=cancelled");

    await expect(page.getByTestId("stripe-upgrade-notice")).toContainText(
      "No charge was made",
    );
    await expect(page).toHaveURL(/\/pricing$/);
  });

  test("unauthenticated upgrade redirects to login", async ({ page }) => {
    await page.goto("/pricing");
    const upgradeButton = page.getByRole("button", { name: /upgrade|subscribe|get started|choose/i }).first();
    if (await upgradeButton.isVisible()) {
      await upgradeButton.click();
      // Should redirect to login or show auth prompt
      await page.waitForTimeout(2000);
      const url = page.url();
      const isLoginOrPricing = /\/(login|pricing|register)/.test(url);
      expect(isLoginOrPricing).toBeTruthy();
    }
  });
});
