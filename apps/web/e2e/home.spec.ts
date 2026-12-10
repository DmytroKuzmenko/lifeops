import { type Page, expect, test } from '@playwright/test';

interface TaskOptions {
  favorite?: boolean;
  check?: boolean;
  aliases?: string[];
}

async function createTask(page: Page, title: string, options: TaskOptions = {}) {
  await page.goto('/tasks/new');
  await page.getByTestId('task-title').locator('input').fill(title);
  for (const alias of options.aliases ?? []) {
    const input = page.getByTestId('alias-input').locator('input');
    await input.fill(alias);
    await input.press('Enter');
  }
  if (options.check) await page.getByTestId('mode-check').click();
  if (options.favorite) await page.getByTestId('task-favorite').click();
  await page.getByTestId('save-task').click();
  await expect(page).toHaveURL(/\/tasks$/);
}

const tile = (page: Page, title: string) =>
  page.getByTestId('task-tile').filter({ hasText: title });

test.describe('home', () => {
  test('invites to create the first task when the catalog is empty', async ({ page }) => {
    await page.goto('/home');
    await expect(page.getByTestId('home-empty')).toBeVisible();
    await page.getByTestId('create-first-task').click();
    await expect(page).toHaveURL(/\/tasks\/new$/);
  });

  test('starts a favorite timer task with one tap', async ({ page }) => {
    await createTask(page, 'Reading', { favorite: true });
    await page.getByTestId('tab-home').click();

    await tile(page, 'Reading').click();
    await expect(page.getByTestId('timer-title')).toHaveText('Reading');
    await expect(tile(page, 'Reading').getByTestId('tile-state')).toHaveText('Running');
  });

  test('checks off a favorite check task with one tap', async ({ page }) => {
    await createTask(page, 'Brush teeth', { favorite: true, check: true });
    await page.getByTestId('tab-home').click();

    await tile(page, 'Brush teeth').click();
    await expect(page.locator('ion-toast').filter({ hasText: 'checked off' })).toBeVisible();
    await expect(page.getByTestId('timer-bar')).toBeHidden();
  });

  test('shows recently used tasks that are not favorites', async ({ page }) => {
    await createTask(page, 'Lunch');
    await page.goto('/home');
    await expect(page.getByTestId('home-no-tiles')).toBeVisible();

    await page.getByTestId('tab-tasks').click();
    await page
      .getByTestId('task-item')
      .filter({ hasText: 'Lunch' })
      .getByTestId('launch-task')
      .click();
    await page.getByTestId('timer-stop').click();

    await page.getByTestId('tab-home').click();
    await expect(page.getByTestId('recent-tiles')).toContainText('Lunch');
  });

  test('long press offers the other actions', async ({ page }) => {
    await createTask(page, 'Reading', { favorite: true });
    await page.getByTestId('tab-home').click();

    await tile(page, 'Reading').dispatchEvent('contextmenu');
    const sheet = page.locator('ion-action-sheet');
    await expect(sheet).toContainText('Start timer');
    await sheet.getByRole('button', { name: 'Check off' }).click();

    await expect(page.locator('ion-toast').filter({ hasText: 'checked off' })).toBeVisible();
    await expect(page.getByTestId('timer-bar')).toBeHidden();
  });
});

test.describe('search', () => {
  test.beforeEach(async ({ page }) => {
    await createTask(page, 'Reading');
    await createTask(page, 'Watch a movie', { aliases: ['film'] });
    await page.getByTestId('tab-home').click();
    await page.getByTestId('open-search').click();
    await expect(page).toHaveURL(/\/home\/search$/);
  });

  const input = (page: Page) => page.getByTestId('search-input').locator('input');
  const results = (page: Page) => page.getByTestId('search-result');

  test('shows results from the second character, tolerating typos and aliases', async ({
    page,
  }) => {
    await input(page).fill('r');
    await expect(page.getByTestId('search-hint')).toBeVisible();

    await input(page).fill('re');
    await expect(results(page).first()).toContainText('Reading');

    await input(page).fill('redaing');
    await expect(results(page)).toHaveCount(1);

    await input(page).fill('film');
    await expect(results(page)).toHaveCount(1);
    await expect(results(page).first()).toContainText('Watch a movie');
  });

  test('launches a result with one tap and returns home', async ({ page }) => {
    await input(page).fill('read');
    await results(page).first().click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('timer-title')).toHaveText('Reading');
  });

  test('creates a task from a query without matches', async ({ page }) => {
    await input(page).fill('Vacuum');
    await expect(page.getByTestId('search-empty')).toContainText('Nothing found for "Vacuum"');
    await page.getByTestId('search-create').click();

    await expect(results(page)).toHaveCount(1);
    await expect(results(page).first()).toContainText('Vacuum');
  });
});
