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

  test("billing date sorting, monthly/custom combined PDF exports, and individual direct PDF download work", async ({
    page,
  }) => {
    test.skip(!createdInvoiceNumber, "depends on the create test running first");

    await login(page);
    await page.goto("/billing");
    await expectNoHorizontalOverflow(page);

    // 1. Verify sort selector defaults to desc and can switch to asc
    const sortSelect = page.getByLabel("Sort invoices by date");
    await expect(sortSelect).toHaveValue("desc");
    await sortSelect.selectOption("asc");
    await expect(sortSelect).toHaveValue("asc");
    await page.waitForTimeout(400);

    // 2. Open Monthly Export sheet and verify previous calendar month is pre-selected
    await page.getByRole("button", { name: /monthly export/i }).click();
    const now = new Date();
    const expectedPrevMonth = now.getMonth() === 0 ? 12 : now.getMonth();
    const expectedPrevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    await expect(page.locator("#monthly-export-month")).toHaveValue(String(expectedPrevMonth));
    await expect(page.locator("#monthly-export-year")).toHaveValue(String(expectedPrevYear));

    // Switch to current month & year so we match the invoice created above and trigger combined PDF download
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    await page.locator("#monthly-export-month").selectOption(String(currentMonth));
    await page.locator("#monthly-export-year").fill(String(currentYear));
    const monthlyDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /^export pdf$/i }).click();
    const monthlyDownload = await monthlyDownloadPromise;
    expect(monthlyDownload.suggestedFilename()).toBe(
      `SPN_TEX_Invoices_${monthNames[currentMonth - 1]}_${currentYear}.pdf`
    );

    // 3. Open Custom Date-Range Export sheet, validate From > To, then export combined PDF
    await page.getByRole("button", { name: /date range export/i }).click();
    const todayStr = new Date().toISOString().split("T")[0];
    await page.locator("#range-export-from").fill("2099-12-31");
    await page.locator("#range-export-to").fill("2020-01-01");
    await expect(page.getByText(/from date cannot be later than to date/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /^export pdf$/i })).toBeDisabled();

    await page.locator("#range-export-from").fill(todayStr);
    await page.locator("#range-export-to").fill(todayStr);
    const rangeDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /^export pdf$/i }).click();
    const rangeDownload = await rangeDownloadPromise;
    expect(rangeDownload.suggestedFilename()).toBe(
      `SPN_TEX_Invoices_${todayStr}_to_${todayStr}.pdf`
    );

    // 4. Open individual invoice and verify direct PDF download filename and separate Print button
    await page.getByText(createdInvoiceNumber).first().click();
    await page.waitForURL(/\/billing\/[a-f0-9]+$/);
    await expect(page.locator("#printable-invoice")).toBeVisible();
    await expect(page.getByRole("button", { name: /^print$/i })).toBeVisible();

    const billNo = createdInvoiceNumber.split("/").pop();
    const singleDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /download pdf/i }).click();
    const singleDownload = await singleDownloadPromise;
    const singleFilename = singleDownload.suggestedFilename();
    expect(singleFilename).toMatch(
      new RegExp(`^${billNo} \\d{2} \\d{2} E2E Test Customer\\.pdf$`)
    );

    // 5. Desktop/laptop browser (even at 375px viewport) keeps window.print()
    await page.evaluate(() => {
      window.__desktopPrintTitle = null;
      window.print = () => {
        window.__desktopPrintTitle = document.title;
        window.dispatchEvent(new Event("afterprint"));
      };
    });
    await page.getByRole("button", { name: /^print$/i }).click();
    const printCheck = await page.evaluate(() => ({
      printedTitle: window.__desktopPrintTitle,
      restoredTitle: document.title,
    }));
    expect(printCheck.printedTitle).toMatch(
      new RegExp(`^${billNo} \\d{2} \\d{2} E2E Test Customer$`)
    );
    expect(printCheck.restoredTitle).toBe("SPN TEX Production ERP");

    // 6. Real Android mobile user-agent Print routes to PDF generation instead of window.print()
    const detailUrl = page.url();
    const androidCtx = await page.context().browser().newContext({
      viewport: { width: 390, height: 844 },
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
      acceptDownloads: true,
    });
    try {
      const mobilePage = await androidCtx.newPage();
      await login(mobilePage);
      await mobilePage.goto(detailUrl);
      await expect(mobilePage.locator("#printable-invoice")).toBeVisible();
      await expect(mobilePage.getByRole("button", { name: /share via whatsapp/i })).toBeVisible();
      await mobilePage.evaluate(() => {
        window.__calledWindowPrint = false;
        window.print = () => {
          window.__calledWindowPrint = true;
        };
      });
      // Even when browser reports pdfViewerEnabled=true on Android Chrome, Print downloads the named PDF (never unnamed blob: "document")
      const mobilePrintDlPromise = mobilePage.waitForEvent("download");
      await mobilePage.getByRole("button", { name: /^print$/i }).click();
      const mobilePrintDl = await mobilePrintDlPromise;
      expect(mobilePrintDl.suggestedFilename()).toMatch(
        new RegExp(`^${billNo} \\d{2} \\d{2} E2E Test Customer\\.pdf$`)
      );
      const calledWindowPrint = await mobilePage.evaluate(() => window.__calledWindowPrint);
      expect(calledWindowPrint).toBe(false);
    } finally {
      await androidCtx.close();
    }
  });
});
