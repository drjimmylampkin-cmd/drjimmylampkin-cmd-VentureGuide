import { test, expect } from "@playwright/test";

/**
 * Smoke tests — exercise the critical user-facing surface so regressions
 * in the layout, splash screen, or routing surface quickly.
 *
 * These tests intentionally stay shallow. Deeper flow coverage (registration,
 * wizard completion, document generation, Stripe checkout) should live in
 * dedicated specs under e2e/ as they're built out.
 */

test.describe("public smoke", () => {
  test("home loads and shows brand mark", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/VentureGuide/i);
    await expect(page.getByRole("link", { name: /VentureGuide/i }).first()).toBeVisible();
  });

  test("skip-to-content link is exposed for keyboard users", async ({ page }) => {
    await page.goto("/");
    const skip = page.locator("a.skip-to-content");
    await expect(skip).toHaveAttribute("href", "#main-content");
    await expect(page.locator("main#main-content")).toBeVisible();
  });

  test("compliance page is reachable from nav", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Compliance/i }).first().click();
    await expect(page).toHaveURL(/\/compliance/);
  });

  test("login page renders form fields", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByTestId("input-login-username")).toBeVisible();
    await expect(page.getByTestId("input-login-password")).toBeVisible();
  });

  test("login form surfaces zod validation errors inline", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("button-login-submit").click();
    await expect(page.getByText("Username or email is required")).toBeVisible();
    await expect(page.getByText("Password is required")).toBeVisible();
  });
});
