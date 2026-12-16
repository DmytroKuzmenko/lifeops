import { readFileSync } from 'node:fs';

import { type Page, expect, test } from './fixtures';

async function createTask(page: Page, title: string) {
  await page.goto('/tasks/new');
  await page.getByTestId('task-title').locator('input').fill(title);
  await page.getByTestId('save-task').click();
  await expect(page).toHaveURL(/\/tasks$/);
}

async function recordSomething(page: Page) {
  await createTask(page, 'Reading');
  await page
    .getByTestId('task-item')
    .filter({ hasText: 'Reading' })
    .getByTestId('launch-task')
    .click();
  await expect(page.getByTestId('timer-bar')).toBeVisible();
  await page.waitForTimeout(1100);
  await page.getByTestId('timer-stop').click();
  await expect(page.getByTestId('timer-bar')).toBeHidden();
}

async function exportFile(page: Page): Promise<string> {
  await page.getByTestId('tab-settings').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('export-data').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^lifeops-export-\d{4}-\d{2}-\d{2}\.json$/);
  const path = test.info().outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return path;
}

const confirm = (page: Page, name: string) =>
  page.locator('ion-alert').last().getByRole('button', { name }).click();
const toast = (page: Page, text: string) => page.locator('ion-toast').filter({ hasText: text });

test('export → erase → import restores the data', async ({ page }) => {
  await recordSomething(page);
  const path = await exportFile(page);
  expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({
    format: 'lifeops-export',
    version: 1,
  });

  await page.getByTestId('erase-data').click();
  await confirm(page, 'Erase');
  await expect(toast(page, 'All data erased')).toBeVisible();
  await page.getByTestId('tab-tasks').click();
  await expect(page.getByTestId('task-list-empty')).toBeVisible();

  await page.getByTestId('tab-settings').click();
  await page.getByTestId('import-file').setInputFiles(path);
  await expect(toast(page, 'Imported 1 tasks and 1 entries')).toBeVisible();

  await page.getByTestId('tab-tasks').click();
  await expect(page.getByTestId('task-item')).toHaveCount(1);
  await page.getByTestId('tab-history').click();
  await expect(page.getByTestId('history-entry')).toHaveCount(1);
});

test('importing into existing data asks to merge or replace', async ({ page }) => {
  await recordSomething(page);
  const path = await exportFile(page);
  await createTask(page, 'Lunch');

  await page.getByTestId('tab-settings').click();
  await page.getByTestId('import-file').setInputFiles(path);
  await expect(page.locator('ion-alert').last()).toContainText(
    'Replace it with the file, or merge both',
  );
  await confirm(page, 'Merge');
  await expect(toast(page, 'Imported')).toBeVisible();

  await page.getByTestId('tab-tasks').click();
  await expect(page.getByTestId('task-item')).toHaveCount(2);

  await page.getByTestId('tab-settings').click();
  await page.getByTestId('import-file').setInputFiles(path);
  await confirm(page, 'Replace');
  await expect(toast(page, 'Imported')).toBeVisible();
  await page.getByTestId('tab-tasks').click();
  await expect(page.getByTestId('task-item')).toHaveCount(1);
});

test('rejects a file that is not a LifeOps export', async ({ page }) => {
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(toast(page, 'This is not a LifeOps export file.')).toBeVisible();
});

test('loads and removes demo data without touching own data', async ({ page }) => {
  await createTask(page, 'My own task');
  await page.getByTestId('tab-settings').click();
  await page.getByTestId('demo-load').click();
  await expect(toast(page, 'Demo data loaded')).toBeVisible();

  await page.getByTestId('demo-remove').click();
  await confirm(page, 'Remove demo data');
  await expect(toast(page, 'Demo data removed')).toBeVisible();
  await expect(page.getByTestId('demo-load')).toBeVisible();

  await page.getByTestId('tab-tasks').click();
  await expect(page.getByTestId('task-item')).toHaveCount(1);
  await expect(page.getByTestId('task-item')).toContainText('My own task');
});
