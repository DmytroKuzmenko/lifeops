import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';

import { expect, test as base } from '@playwright/test';

// Runs against the production build (see the `*-pwa` projects in playwright.config.ts):
// the service worker is disabled in dev mode.

/** A server of its own for a test that has to take the server down. */
const test = base.extend<{ ownServer: { url: string; stop: () => Promise<void> } }>({
  // eslint-disable-next-line no-empty-pattern
  ownServer: async ({}, use) => {
    const script = join(__dirname, 'serve-dist.mjs');
    const server = spawn(process.execPath, [script, '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const exited = once(server, 'exit');
    const [line] = await once(server.stdout, 'data');
    const url = /http:\/\/localhost:\d+/.exec(String(line))![0];
    const stop = async () => {
      server.kill();
      await exited;
    };
    await use({ url, stop });
    await stop();
  },
});

test('serves an installable manifest with real icons', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    name: 'LifeOps',
    short_name: 'LifeOps',
    display: 'standalone',
    start_url: './',
  });

  const icons = manifest.icons as { src: string; sizes: string; purpose: string }[];
  for (const [size, purpose] of [
    ['192x192', 'any'],
    ['512x512', 'any'],
    ['512x512', 'maskable'],
  ]) {
    expect(icons.some((icon) => icon.sizes === size && icon.purpose === purpose)).toBe(true);
  }
  for (const icon of icons) {
    const file = await request.get(icon.src);
    expect(file.ok(), icon.src).toBe(true);
  }
});

test('works offline once the service worker has cached the app', async ({
  page,
  context,
  ownServer,
}) => {
  await page.goto(`${ownServer.url}/welcome`);
  await page.getByTestId('welcome-empty').click();
  await expect(page).toHaveURL(/\/home$/);

  // Wait until the service worker is active and has prefetched the whole app shell.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const prefetched = await page.evaluate(async () => {
    const manifest = await (await fetch('/ngsw.json')).json();
    const groups = manifest.assetGroups as { installMode: string; urls: string[] }[];
    return groups.filter((group) => group.installMode === 'prefetch').flatMap(({ urls }) => urls);
  });
  expect(prefetched.length).toBeGreaterThan(10);
  await expect
    .poll(
      () =>
        page.evaluate(async (urls) => {
          const hits = await Promise.all(urls.map((url) => caches.match(url)));
          return urls.filter((_, index) => !hits[index]);
        }, prefetched),
      { timeout: 30_000 },
    )
    .toEqual([]);

  // In Firefox setOffline() does not reach the service worker: its requests still get to the
  // server. So the server goes down too, and a file that is not cached proves it is gone.
  await context.setOffline(true);
  await ownServer.stop();
  await page.reload();
  const uncached = await page.evaluate(() =>
    fetch('/not-cached.json').then(
      (response) => response.ok,
      () => false,
    ),
  );
  expect(uncached).toBe(false);
  await expect(page.getByTestId('home-empty')).toBeVisible();

  // Data still works offline: create a task and see it on the Tasks tab.
  await page.getByTestId('create-first-task').click();
  await page.getByTestId('task-title').locator('input').fill('Offline task');
  await page.getByTestId('save-task').click();
  await expect(page.getByTestId('task-item')).toContainText('Offline task');

  // Translations come from the cache too.
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('language-de').click();
  await expect(page.getByTestId('tab-settings')).toContainText('Einstellungen');
});
