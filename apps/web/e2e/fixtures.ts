import { test as base, expect } from '@playwright/test';

/**
 * Every test starts as a user who chose "Start empty" on the welcome page, so specs can go
 * straight to the screen they test. The first-run flow itself is covered in welcome.spec.ts.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.goto('/welcome');
    await page.getByTestId('welcome-empty').click();
    await expect(page).toHaveURL(/\/home$/);
    await use(page);
  },
});

export { expect };
export type { Page } from '@playwright/test';
