import { defineConfig, devices } from "@playwright/test";

// E2E backend runs on a dedicated port against an in-memory Mongo instance
// (see backend/tests/e2e-server/start.js) — never the real MONGO_URI/.env
// or the dev server on 5000. Frontend dev server is pointed at it via
// VITE_API_URL.
const BACKEND_PORT = 5057;
const BACKEND_READY_PORT = 5058;
// app.js's CORS allowlist only permits localhost:5173/5174 (plus prod
// origins) — use one of those rather than an arbitrary port.
const FRONTEND_PORT = 5174;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false, // tests share one seeded backend/db; avoid cross-test interference
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 30000,
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-375",
      use: { viewport: { width: 375, height: 812 } },
    },
    {
      name: "tablet-768",
      use: { viewport: { width: 768, height: 1024 } },
    },
    {
      name: "desktop-1440",
      use: { viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: "node ../backend/tests/e2e-server/start.js",
      url: `http://localhost:${BACKEND_READY_PORT}`,
      timeout: 60000,
      reuseExistingServer: false,
      stdout: "pipe",
      stderr: "pipe",
      env: {
        E2E_BACKEND_PORT: String(BACKEND_PORT),
        E2E_READY_PORT: String(BACKEND_READY_PORT),
      },
    },
    {
      command: `npx vite --port ${FRONTEND_PORT} --strictPort`,
      url: `http://localhost:${FRONTEND_PORT}`,
      timeout: 60000,
      reuseExistingServer: false,
      env: {
        VITE_API_URL: `http://localhost:${BACKEND_PORT}/api`,
      },
    },
  ],
});
