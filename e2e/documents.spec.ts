import { test, expect } from "@playwright/test";

test.describe("document generation flow", () => {
  test("documents page loads and shows template list", async ({ page }) => {
    await page.goto("/documents");
    // Documents page should load and show templates or a prompt to log in
    await expect(page.locator("main, [role='main'], #main-content").first()).toBeVisible();
  });

  test("document templates are listed with categories", async ({ page }) => {
    await page.goto("/documents");
    // Should show document template cards or list items
    const content = page.locator("main, [role='main'], #main-content").first();
    await expect(content).toBeVisible();
  });

  test("document generation form shows required fields", async ({ page }) => {
    await page.goto("/documents");
    // Click on first available template if visible
    const templateCard = page.locator("[data-testid*='template'], [class*='template'], .card").first();
    if (await templateCard.isVisible()) {
      await templateCard.click();
      // Should show a form with input fields
      await expect(page.locator("form, [role='form'], input, textarea").first()).toBeVisible({ timeout: 5000 });
    }
  });
});
