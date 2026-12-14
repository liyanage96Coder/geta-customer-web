import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs the production build in live mode against the standalone mock server, so tests
 * cover real HTTP, cookies, CSRF and STOMP. MOCK_TIME pins Colombo to 13:00 for stable menus.
 * PW_CHROMIUM lets a machine with a pre-installed Chromium skip the download.
 */
const PORT = Number(process.env.E2E_PORT ?? 3300);
const MOCK = Number(process.env.E2E_MOCK_PORT ?? 8380);
const base = `http://localhost:${PORT}`;
const launch = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  use: { baseURL: base, trace: 'retain-on-failure', screenshot: 'only-on-failure', timezoneId: 'Asia/Colombo', locale: 'en-LK', launchOptions: launch },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions: launch } },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions: launch }, grep: /@mobile/ },
  ],
  webServer: [
    {
      command: `pnpm mock:server`,
      url: `http://localhost:${MOCK}/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        MOCK_PORT: String(MOCK),
        MOCK_TIME: '13:00',
        MOCK_SPEED: '4',
        MOCK_QUIET: '1',
        MOCK_STRICT: '1',
        APP_URL: base,
        MOCK_PUBLIC_URL: `http://localhost:${MOCK}`,
      },
    },
    {
      command: `node .next/standalone/server.js`,
      url: `${base}/api/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(PORT),
        HOSTNAME: '127.0.0.1',
        NODE_ENV: 'production',
        ALLOW_DEMO: 'true',
        NEXT_PUBLIC_API_MODE: 'live',
        APP_URL: base,
        NEXT_PUBLIC_SITE_URL: base,
        API_BASE_URL: `http://localhost:${MOCK}/api/v1`,
        WS_URL: `ws://localhost:${MOCK}/ws`,
      },
    },
  ],
});
