import { test, expect } from "@playwright/test";
import { login, expectNoHorizontalOverflow } from "./helpers/common.js";

// The app's <label> elements are plain text (no htmlFor/id association),
// so getByLabel() can't resolve them — use "label text immediately
// followed by its control" instead, matching the actual DOM structure.
const controlAfterLabel = (page, labelText) =>
  page.locator(`label:has-text("${labelText}") + input, label:has-text("${labelText}") + select`);

test.describe.serial("Invoice lifecycle", () => {
  let createdInvoiceNumber;

  test("create a new invoice end-to-end and confirm it appears in the billing list", async ({
    page,
  }) => {
    await login(page);
    await expectNoHorizontalOverflow(page);

    await page.goto("/billing/new");
    await expectNoHorizontalOverflow(page);

    await controlAfterLabel(page, "Customer *")
      .first()
      .selectOption({ label: "E2E Test Customer" });
    await controlAfterLabel(page, "Vehicle Number *").fill("TN33AB1234");

    await page.locator("button", { hasText: "Add" }).first().click();

    await controlAfterLabel(page, "Towel Type *").selectOption({ label: "Cotton" });
    await controlAfterLabel(page, "Qty *").fill("10");
    await controlAfterLabel(page, "Rate (₹) *").fill("100");

    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: "Create Invoice" }).click();
    await page.waitForURL(/\/billing\/[a-f0-9]+$/);
    await expectNoHorizontalOverflow(page);

    // 10*100=1000 sub, +2.5% SGST +2.5% CGST = 1050.00
    await expect(page.getByText(/1,050\.00|1050\.00/).first()).toBeVisible();

    const invoiceNoText = await page.getByText("Invoice No:").locator("..").textContent();
    const match = invoiceNoText.match(/\d{2}-\d{2}\/\d+/);
    createdInvoiceNumber = match && match[0];
    expect(createdInvoiceNumber).toBeTruthy();

    await page.goto("/billing");
    await expectNoHorizontalOverflow(page);
    await expect(page.getByText(createdInvoiceNumber)).toBeVisible();
  });

  test("edit the invoice and confirm the updated total reflects on the detail page", async ({
    page,
  }) => {
    test.skip(!createdInvoiceNumber, "depends on the create test running first");

    await login(page);
    await page.goto("/billing");
    await page.getByText(createdInvoiceNumber).click();
    await page.waitForURL(/\/billing\/[a-f0-9]+$/);

    await page.getByRole("button", { name: /edit/i }).click();
    await page.waitForURL(/\/billing\/[a-f0-9]+\/edit$/);
    await expectNoHorizontalOverflow(page);

    await controlAfterLabel(page, "Qty *").fill("20");

    await page.getByRole("button", { name: "Save Changes" }).click();
    await page.waitForURL(/\/billing\/[a-f0-9]+$/);
    await expectNoHorizontalOverflow(page);

    // 20*100=2000 sub, +5% tax = 2100.00
    await expect(page.getByText(/2,100\.00|2100\.00/).first()).toBeVisible();
  });

  test("search and pagination work on the billing list", async ({ page }) => {
    await login(page);
    await page.goto("/billing");
    await expectNoHorizontalOverflow(page);

    const searchInput = page.getByPlaceholder(/search/i);
    await searchInput.fill("zzz-no-such-invoice-zzz");
    await page.waitForTimeout(500); // debounce in BillingPage
    await expect(page.getByText(/no invoices found/i)).toBeVisible();

    await searchInput.fill("");
    await page.waitForTimeout(500);

    // Pagination controls appear once there's at least one page of results
    const pageIndicator = page.getByText(/Page \d+ of \d+/);
    await expect(pageIndicator).toBeVisible();
    const prevButton = page.getByRole("button", { name: "Previous" });
    await expect(prevButton).toBeDisabled();
  });

  test("recording a full payment shows the PAID badge", async ({ page }) => {
    test.skip(!createdInvoiceNumber, "depends on the create test running first");

    await login(page);
    await page.goto("/billing");
    await expectNoHorizontalOverflow(page);

    const invoiceCard = page.locator(".card", { hasText: createdInvoiceNumber });
    await invoiceCard.getByRole("button", { name: /record/i }).click();

    // Amount + Payment Date are pre-filled (remaining balance / today) by
    // openPaymentSheet(); only need to submit.
    await page.getByRole("button", { name: "Save Receipt" }).click();

    await expect(invoiceCard.getByText("PAID").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});
