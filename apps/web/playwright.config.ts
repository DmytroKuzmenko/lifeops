import { defineConfig, devices } from '@playwright/test';

const devPort = 4300;
const distPort = 4400;
const isCI = !!process.env['CI'];

// A fixed zone keeps day boundaries deterministic on any machine.
const zone = { timezoneId: 'Europe/Berlin', locale: 'en-US' };

// Mobile-first (D-001): every engine runs on a phone-sized touch screen.
// Playwright has no Firefox phone, so Firefox takes the Pixel 7 screen and keeps its own user agent.
const engines = {
  chromium: devices['Pixel 7'],
  firefox: { ...devices['Pixel 7'], defaultBrowserType: 'firefox', userAgent: undefined },
  webkit: devices['iPhone 15'],
} as const;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : 1,
  reporter: isCI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'off',
  },
  // Run one engine with `--project='firefox*'`.
  projects: Object.entries(engines).flatMap(([engine, device]) => [
    {
      name: engine,
      testIgnore: /pwa\.spec\.ts/,
      use: { ...device, ...zone, baseURL: `http://localhost:${devPort}` },
    },
    {
      // Production build: service worker, offline, manifest (V0-SCOPE F10).
      name: `${engine}-pwa`,
      testMatch: /pwa\.spec\.ts/,
      use: { ...device, ...zone, baseURL: `http://localhost:${distPort}`, serviceWorkers: 'allow' },
    },
  ]),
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
