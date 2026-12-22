// Screenshots for the README, taken from the production build with demo data and a fixed clock.
// Usage: pnpm ng build && node e2e/serve-dist.mjs 4400 & node scripts/readme-screenshots.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, devices } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4400';
const out = join(dirname(fileURLToPath(import.meta.url)), '../../../docs/images');
const now = new Date('2026-12-10T18:40:00+01:00');

const browser = await chromium.launch();

async function session(colorScheme) {
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    deviceScaleFactor: 2,
    colorScheme,
    timezoneId: 'Europe/Berlin',
    locale: 'en-US',
  });
  const page = await context.newPage();
  // Start at a fixed moment, then let time flow so Ionic transitions complete normally.
  await page.clock.install({ time: now });
  await page.clock.resume();
  await page.goto(`${base}/welcome`);
  await page.getByTestId('welcome-demo').click();
  await page.waitForURL(/\/home$/);
  return page;
}

const settle = (page) => page.waitForTimeout(1500);
const shot = (page, name) => page.screenshot({ path: join(out, `${name}.png`) });

// Light: home with a running timer, history, search, long press.
const light = await session('light');
await light.getByTestId('task-tile').filter({ hasText: 'German lesson' }).click();
await light.getByTestId('timer-bar').waitFor();
await light.clock.fastForward('18:20');
await settle(light);
await shot(light, 'home');

await light.getByTestId('tab-history').click();
await settle(light);
await shot(light, 'history');

await light.getByTestId('tab-home').click();
await light.getByTestId('open-search').click();
await light.getByTestId('search-input').locator('input').fill('redaing');
await settle(light);
await shot(light, 'search');

await light.goto(`${base}/home`);
await light.getByTestId('task-tile').filter({ hasText: 'Reading' }).dispatchEvent('contextmenu');
await settle(light);
await shot(light, 'long-press');

// Dark: home.
const dark = await session('dark');
await dark.getByTestId('task-tile').filter({ hasText: 'Reading' }).click();
await dark.getByTestId('timer-bar').waitFor();
await dark.clock.fastForward('07:42');
await settle(dark);
await shot(dark, 'home-dark');

await browser.close();
console.log('screenshots written to', out);
