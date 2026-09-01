import { defineConfig } from "@playwright/test";

// Config for "live" E2E mode — driven by tests/e2e-live/run.cjs, which
// starts the real backend/frontend dev servers (against a test/staging
// database — see run.cjs's assertSafeToRun) BEFORE invoking this config, so
// unlike playwright.config.js there is no `webServer` block here: the
// servers are already running by the time Playwright starts.
//
// Reuses the exact same spec files as the isolated suite (testDir points
// at ../e2e) so both modes exercise identical scenarios.
if (!process.env.E2E_LIVE_FRONTEND_URL) {
  throw new Error(
    "E2E_LIVE_FRONTEND_URL is not set — this config must be run via " +
      "`npm run test:e2e:live`, not directly."
  );
}

export default defineConfig({
  testDir: "../e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 30000,
  use: {
    baseURL: process.env.E2E_LIVE_FRONTEND_URL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "mobile-375", use: { viewport: { width: 375, height: 812 } } },
    { name: "tablet-768", use: { viewport: { width: 768, height: 1024 } } },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
