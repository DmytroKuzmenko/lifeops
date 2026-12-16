import { expect, test } from '@playwright/test';

// Runs against the production build (see the `pwa` project in playwright.config.ts):
// the service worker is disabled in dev mode.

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

test('works offline once the service worker has cached the app', async ({ page, context }) => {
  await page.goto('/welcome');
  await page.getByTestId('welcome-empty').click();
  await expect(page).toHaveURL(/\/home$/);

  // Wait until the service worker is active and has prefetched the app shell.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const names = await caches.keys();
          let entries = 0;
          for (const name of names) entries += (await (await caches.open(name)).keys()).length;
          return entries;
        }),
      { timeout: 30_000 },
    )
    .toBeGreaterThan(10);

  await context.setOffline(true);
  await page.reload();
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
  await context.setOffline(false);
});
