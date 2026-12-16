// Rough cold-start measurement of the production build on an emulated mid-range phone.
// Usage: pnpm ng build && node e2e/serve-dist.mjs 4400 & node scripts/measure-startup.mjs
// Real numbers come from the phone itself; this only catches regressions early.
import { chromium, devices } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:4400';
const throttle = Number(process.argv[3] ?? 4);
const runs = 5;

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'allow' });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

await page.goto(`${base}/welcome`);
await page.getByTestId('welcome-demo').click();
await page.waitForURL(/\/home$/);
await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
await page.waitForTimeout(3000); // let the service worker finish prefetching

await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });

async function measure() {
  await page.goto(`${base}/home`, { waitUntil: 'commit' });
  await page.getByTestId('task-tile').first().waitFor();
  return page.evaluate(() => Math.round(performance.now()));
}

const warm = [];
for (let i = 0; i < runs; i++) warm.push(await measure());

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
console.log(`CPU throttling ${throttle}x, ${runs} runs, served by the service worker`);
console.log(`time to first tile: median ${median(warm)} ms (runs: ${warm.join(', ')})`);
await browser.close();
