import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/v3',
  workers: 1,
  timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:5173', serviceWorkers: 'block', actionTimeout: 8000 },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { browserName: 'firefox', viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', use: { browserName: 'webkit', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
})
