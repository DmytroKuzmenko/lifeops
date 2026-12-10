import { defineConfig, devices } from '@playwright/test';

const port = 4300;
const isCI = !!process.env['CI'];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : 1,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'off',
  },
  projects: [
    {
      // Mobile-first (D-001): the reference viewport is an Android phone.
      name: 'mobile-chrome',
      // A fixed zone keeps day boundaries deterministic on any machine.
      use: { ...devices['Pixel 7'], timezoneId: 'Europe/Berlin', locale: 'en-US' },
    },
  ],
  webServer: {
    command: `pnpm ng serve --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
