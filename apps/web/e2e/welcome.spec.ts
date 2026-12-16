import { expect, test } from '@playwright/test';

test.describe('first run', () => {
  test('a new user lands on the welcome page and can start empty', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/welcome$/);

    await page.getByTestId('welcome-empty').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('home-empty')).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/home$/);
  });

  test('demo data fills home, tasks and history', async ({ page }) => {
    await page.goto('/home');
    await expect(page).toHaveURL(/\/welcome$/);

    await page.getByTestId('welcome-demo').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('favorite-tiles').getByTestId('task-tile')).toHaveCount(5);
    await expect(page.getByTestId('recent-tiles')).toBeVisible();

    await page.getByTestId('tab-history').click();
    await expect(page.getByTestId('history-day').first()).toBeVisible();
    await expect(page.getByTestId('history-entry').first()).toBeVisible();
  });
});
