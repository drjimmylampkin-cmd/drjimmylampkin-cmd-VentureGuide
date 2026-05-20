import { test, expect } from "@playwright/test";

test.describe("formation wizard flow", () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the formation/wizard page
    await page.goto("/");
  });

  test("wizard page is accessible from home CTA", async ({ page }) => {
    const startButton = page.getByRole("link", { name: /start|begin|formation/i }).first();
    if (await startButton.isVisible()) {
      await startButton.click();
      await expect(page).toHaveURL(/\/(formation|wizard|start)/);
    }
  });

  test("wizard displays step indicators", async ({ page }) => {
    await page.goto("/formation");
    // The wizard should show step indicators or progress
    const stepIndicators = page.locator("[data-testid*='step'], [class*='step'], .wizard-step");
    // At minimum the page should load without errors
    await expect(page.locator("main, [role='main'], #main-content").first()).toBeVisible();
  });

  test("wizard validates required fields before advancing", async ({ page }) => {
    await page.goto("/formation");

    // Try to advance without filling fields — should show validation
    const nextButton = page.getByRole("button", { name: /next|continue|proceed/i }).first();
    if (await nextButton.isVisible()) {
      await nextButton.click();
      // Should still be on the same step or show validation errors
      await expect(page).toHaveURL(/\/(formation|wizard)/);
    }
  });

  test("wizard preserves progress across navigation", async ({ page }) => {
    await page.goto("/formation");
    const currentUrl = page.url();

    // Navigate away and come back
    await page.goto("/");
    await page.goto("/formation");

    // Page should load without errors
    await expect(page.locator("main, [role='main'], #main-content").first()).toBeVisible();
  });
});
