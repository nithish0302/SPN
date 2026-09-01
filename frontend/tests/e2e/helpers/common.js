// Shared helpers for the Playwright smoke suite. Kept out of tests/e2e/*.spec.js
// so it isn't picked up as its own test file.

export const CREDENTIALS = { username: "e2eadmin", password: "Password123!" };

export async function login(page) {
  await page.goto("/login");
  await page.getByPlaceholder("Enter username").fill(CREDENTIALS.username);
  await page.getByPlaceholder("Enter password").fill(CREDENTIALS.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard/);
}

// Fails the test if the page has horizontal overflow at the current viewport —
// the concrete symptom of the responsive bugs from the earlier audit.
export async function expectNoHorizontalOverflow(page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (scrollWidth > clientWidth) {
    throw new Error(
      `Horizontal overflow at ${page.url()}: documentElement.scrollWidth=${scrollWidth} > clientWidth=${clientWidth}`
    );
  }
}
