import { type Page, expect, test } from './fixtures';

async function createTask(page: Page, title: string) {
  await page.getByTestId('add-task').click();
  await expect(page).toHaveURL(/\/tasks\/new$/);
  await page.getByTestId('task-title').locator('input').fill(title);
  await page.getByTestId('save-task').click();
  await expect(page).toHaveURL(/\/tasks$/);
}

const items = (page: Page) => page.getByTestId('task-item');

test.describe('task catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tasks');
    await expect(page.getByTestId('task-list-empty')).toBeVisible();
  });

  test('creates a task from just a title', async ({ page }) => {
    await createTask(page, 'Reading');
    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText('Reading');
  });

  test('saves with the bottom button, within thumb reach', async ({ page }) => {
    await page.getByTestId('add-task').click();
    await page.getByTestId('task-title').locator('input').fill('Walk');
    await page.getByTestId('save-task-bottom').click();
    await expect(page).toHaveURL(/\/tasks$/);
    await expect(items(page).first()).toContainText('Walk');
  });

  test('requires a title', async ({ page }) => {
    await page.getByTestId('add-task').click();
    await page.getByTestId('save-task').click();
    await expect(page).toHaveURL(/\/tasks\/new$/);
    await expect(page.getByText('Enter a title.')).toBeVisible();
  });

  test('edits all v0 fields and keeps them after a reload', async ({ page }) => {
    await createTask(page, 'Change bed linen');
    await items(page).first().click();

    const alias = page.getByTestId('alias-input').locator('input');
    await alias.fill('sheets');
    await alias.press('Enter');
    await alias.fill('bedding');
    await alias.press('Enter');
    await expect(page.getByTestId('alias-chips')).toContainText('sheets');
    await expect(page.getByTestId('alias-chips')).toContainText('bedding');

    await page.getByTestId('mode-check').click();
    await page.getByTestId('task-duration').locator('input').fill('15');
    await page.getByTestId('task-favorite').click();
    await page.getByTestId('save-task').click();
    await expect(page).toHaveURL(/\/tasks$/);

    await page.reload();
    const item = items(page).first();
    await expect(item).toContainText('sheets, bedding');
    await expect(item).toContainText('15′');
    await expect(item.locator('ion-icon[name="star"]')).toBeVisible();

    await item.click();
    await expect(page.getByTestId('task-duration').locator('input')).toHaveValue('15');
    await expect(page.getByTestId('mode-check')).toHaveClass(/segment-button-checked/);
  });

  test('searches by alias and with a typo', async ({ page }) => {
    await createTask(page, 'Reading');
    await createTask(page, 'Watch a movie');
    await items(page).filter({ hasText: 'Watch a movie' }).click();
    const alias = page.getByTestId('alias-input').locator('input');
    await alias.fill('film');
    await alias.press('Enter');
    await page.getByTestId('save-task').click();

    const search = page.getByTestId('task-search').locator('input');
    await search.fill('film');
    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText('Watch a movie');

    await search.fill('redaing');
    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText('Reading');
  });

  test('deletes a task without history after confirmation', async ({ page }) => {
    await createTask(page, 'Typo task');
    await items(page).first().click();
    await page.getByTestId('delete-task').click();
    await page.locator('ion-alert button', { hasText: 'Delete' }).click();

    await expect(page).toHaveURL(/\/tasks$/);
    await expect(page.getByTestId('task-list-empty')).toBeVisible();
  });

  test('archives and restores a task', async ({ page }) => {
    await createTask(page, 'Reading');
    await items(page).first().click();
    await page.getByTestId('archive-task').click();
    await expect(page).toHaveURL(/\/tasks$/);
    await expect(items(page)).toHaveCount(0);

    await page.getByTestId('show-archived').click();
    await expect(page.getByTestId('archived-item')).toContainText('Reading');
    await page.getByTestId('restore-task').click();
    await expect(page.getByTestId('archived-item')).toHaveCount(0);

    await page.getByTestId('tab-tasks').click();
    await expect(items(page)).toHaveCount(1);
  });
});
