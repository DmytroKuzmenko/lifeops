import { expect, test } from '@playwright/test';

test.describe('app shell', () => {
  test('opens on Home and navigates between tabs', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('tab-home')).toBeVisible();

    await page.getByTestId('tab-history').click();
    await expect(page).toHaveURL(/\/history$/);

    await page.getByTestId('tab-settings').click();
    await expect(page).toHaveURL(/\/settings$/);
  });

  test('switches the UI to German and remembers the choice', async ({ page }) => {
    await page.goto('/settings');

    await page.getByTestId('language-de').click();
    await expect(page.getByTestId('tab-settings')).toContainText('Einstellungen');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');

    await page.reload();
    await expect(page.getByTestId('tab-history')).toContainText('Verlauf');
  });
});
