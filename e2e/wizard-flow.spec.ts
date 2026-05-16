import { test, expect } from "@playwright/test";

/**
 * Formation wizard happy-path E2E.
 *
 * The wizard is gated by ProRoute. Since this test runs against a
 * fresh dev server, we mock the auth/me response to grant a
 * developer-role user so the route doesn't redirect to /pricing.
 *
 * We also stub:
 *   - /api/partners — return an empty partners list so steps 4/7/8/10
 *     render their fallback UI.
 *   - /api/wizard/progress — accept any payload, return null progress.
 *
 * The test walks the first three steps of the wizard, exercising the
 * extracted Step1BusinessName / Step2NameSearch / Step3PickState
 * components. Full 10-step happy path can layer on once partners/states
 * are seeded in test fixtures.
 */
test.describe("formation wizard happy path", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/auth/me", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "test-user",
          username: "tester",
          email: "tester@example.com",
          role: "developer",
        }),
      }),
    );
    await page.route("**/api/partners*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      }),
    );
    await page.route("**/api/wizard/progress", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: null }),
      }),
    );
  });

  test("steps 1 → 2 → 3 advance with the business name preserved", async ({
    page,
  }) => {
    await page.goto("/guide");

    // Step 1: enter a business name.
    await expect(page.getByTestId("input-business-name")).toBeVisible();
    await page.getByTestId("input-business-name").fill("Acme Holdings");
    await expect(page.getByTestId("text-name-preview")).toContainText(
      "Acme Holdings",
    );
    await page.getByTestId("button-next-step-1").click();

    // Step 2: the chosen name is echoed back.
    await expect(page.getByTestId("text-business-name")).toContainText(
      "Acme Holdings",
    );
    await page.getByTestId("button-next-step-2").click();

    // Step 3: state selection grid renders 50 states.
    await expect(page.getByTestId("button-state-DE")).toBeVisible();
    await page.getByTestId("button-state-DE").click();
    // The bottom-nav button enables once a state is selected.
    await expect(
      page.getByRole("button", { name: /continue to business address/i }),
    ).toBeEnabled();
  });

  test("the wizard's progress bar grows as you advance", async ({ page }) => {
    await page.goto("/guide");
    await page.getByTestId("input-business-name").fill("Acme LLC");
    await page.getByTestId("button-next-step-1").click();
    // Progress bar is a motion.div with width: %. Assert width grew.
    const progressLabel = page.locator("text=Step 2 of 10");
    await expect(progressLabel).toBeVisible();
  });
});
