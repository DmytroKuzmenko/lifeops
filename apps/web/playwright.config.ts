import { defineConfig, devices } from '@playwright/test';

const devPort = 4300;
const distPort = 4400;
const isCI = !!process.env['CI'];

// A fixed zone keeps day boundaries deterministic on any machine.
const mobile = { ...devices['Pixel 7'], timezoneId: 'Europe/Berlin', locale: 'en-US' };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : 1,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'off',
  },
  projects: [
    {
      // Mobile-first (D-001): the reference viewport is an Android phone.
      name: 'mobile-chrome',
      testIgnore: /pwa\.spec\.ts/,
      use: { ...mobile, baseURL: `http://localhost:${devPort}` },
    },
    {
      // Production build: service worker, offline, manifest (V0-SCOPE F10).
      name: 'pwa',
      testMatch: /pwa\.spec\.ts/,
      use: { ...mobile, baseURL: `http://localhost:${distPort}`, serviceWorkers: 'allow' },
    },
  ],
  webServer: [
    {
      command: `pnpm ng serve --port ${devPort}`,
      url: `http://localhost:${devPort}`,
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
    {
      command: `pnpm ng build && node e2e/serve-dist.mjs ${distPort}`,
      url: `http://localhost:${distPort}`,
      reuseExistingServer: !isCI,
      timeout: 180_000,
    },
  ],
});
