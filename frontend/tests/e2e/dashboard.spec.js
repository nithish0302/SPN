import { test, expect } from "@playwright/test";
import { login, expectNoHorizontalOverflow } from "./helpers/common.js";

// Bottom nav is mobile-only (< 768px); sidebar is desktop/tablet-only (>= 768px) —
// see frontend/src/styles/global.css `@media (min-width: 768px)`.
async function assertLayoutForViewport(page) {
  const viewport = page.viewportSize();
  const isMobile = viewport.width < 768;

  const bottomNav = page.locator(".bottom-nav");
  const sidebar = page.locator(".sidebar");

  if (isMobile) {
    await expect(bottomNav).toBeVisible();
    await expect(sidebar).toBeHidden();
  } else {
    await expect(bottomNav).toBeHidden();
    await expect(sidebar).toBeVisible();
  }

  await expectNoHorizontalOverflow(page);
}

test.describe("Login and Dashboard", () => {
  test("login loads Dashboard with stat cards, no overflow, correct nav for viewport", async ({
    page,
  }) => {
    await login(page);

    await expect(page.getByText("SPN TEX 👋")).toBeVisible();
    // Dashboard renders two .stat-grid rows: 4 primary stat cards
    // (assignments/workers/pending/low-stock) + 3 business stat cards
    // (invoiced/pending/invoice-count) once loading finishes.
    const statCards = page.locator(".stat-grid .stat-card");
    await expect(statCards.first()).toBeVisible();
    await expect(statCards).toHaveCount(7);

    await assertLayoutForViewport(page);
  });

  test("Quick Actions navigate to the correct routes", async ({ page }) => {
    await login(page);

    // "New Invoice" intentionally opens the billing list, not the create
    // form directly.
    await page
      .locator("button", { hasText: "Invoice" })
      .first()
      .click();
    await page.waitForURL(/\/billing$/);
    await expectNoHorizontalOverflow(page);

    await page.goBack();
    await page.waitForURL(/\/dashboard/);

    await page.locator("button", { hasText: "Cone" }).first().click();
    await page.waitForURL(/\/inventory\/cone-stock/);
    await expectNoHorizontalOverflow(page);

    await page.goBack();
    await page.waitForURL(/\/dashboard/);

    await page.locator("button", { hasText: "Wrap" }).first().click();
    await page.waitForURL(/\/inventory\/wrap-stock/);
    await expectNoHorizontalOverflow(page);
  });
});
