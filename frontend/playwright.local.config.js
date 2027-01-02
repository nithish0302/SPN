import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/v3',
  workers: 1,
  timeout: 90000,
  use: { baseURL: 'http://127.0.0.1:5173', serviceWorkers: 'block', actionTimeout: 8000 },
  projects: [
    { name: 'chrome-laptop', use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 1366, height: 768 } } },
    { name: 'edge-desktop', use: { browserName: 'chromium', channel: 'msedge', viewport: { width: 1920, height: 1080 } } },
    { name: 'firefox-laptop', use: { browserName: 'firefox', viewport: { width: 1280, height: 720 } } },
    { name: 'webkit-tablet', use: { browserName: 'webkit', viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true } },
    { name: 'small-phone', use: { browserName: 'chromium', viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true } },
    { name: 'landscape-phone', use: { browserName: 'chromium', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { browserName: 'firefox', viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', use: { browserName: 'webkit', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
})
