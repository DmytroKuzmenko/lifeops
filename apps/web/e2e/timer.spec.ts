import { type Page, expect, test } from '@playwright/test';

async function createTask(page: Page, title: string, mode: 'timer' | 'check' = 'timer') {
  await page.getByTestId('add-task').click();
  await page.getByTestId('task-title').locator('input').fill(title);
  if (mode === 'check') await page.getByTestId('mode-check').click();
  await page.getByTestId('save-task').click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByTestId('task-item').filter({ hasText: title })).toBeVisible();
}

const launch = (page: Page, title: string) =>
  page.getByTestId('task-item').filter({ hasText: title }).getByTestId('launch-task').click();

const bar = (page: Page) => page.getByTestId('timer-bar');
// The newest alert; a dismissed one can still be animating out.
const alertButton = (page: Page, name: string) =>
  page.locator('ion-alert').last().getByRole('button', { name });

test.describe('timer', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto('/tasks');
    await createTask(page, 'Reading');
  });

  test('starts, pauses, resumes and stops', async ({ page }) => {
    await launch(page, 'Reading');
    await expect(bar(page)).toBeVisible();
    await expect(page.getByTestId('timer-title')).toHaveText('Reading');

    await page.clock.fastForward('01:05');
    await expect(page.getByTestId('timer-elapsed')).toHaveText(/^1:0\d$/);

    await page.getByTestId('timer-pause').click();
    await expect(page.getByTestId('timer-paused')).toBeVisible();
    const pausedAt = await page.getByTestId('timer-elapsed').innerText();
    await page.clock.fastForward('10:00');
    await expect(page.getByTestId('timer-elapsed')).toHaveText(pausedAt);

    await page.getByTestId('timer-resume').click();
    await expect(page.getByTestId('timer-pause')).toBeVisible();

    await page.getByTestId('timer-stop').click();
    await expect(bar(page)).toBeHidden();
    await expect(page.locator('ion-toast')).toContainText('"Reading" stopped');
  });

  test('is visible on every tab and survives a reload', async ({ page }) => {
    await launch(page, 'Reading');
    await page.getByTestId('tab-history').click();
    await expect(bar(page)).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('timer-title')).toHaveText('Reading');
  });

  test('asks before switching to another task', async ({ page }) => {
    await createTask(page, 'Lunch');
    await launch(page, 'Reading');
    await expect(bar(page)).toBeVisible();

    await launch(page, 'Lunch');
    await expect(page.locator('ion-alert').last()).toContainText(
      'Stop "Reading" and start "Lunch"?',
    );
    await alertButton(page, 'Cancel').click();
    await expect(page.getByTestId('timer-title')).toHaveText('Reading');

    await launch(page, 'Lunch');
    await alertButton(page, 'Stop and start').click();
    await expect(page.getByTestId('timer-title')).toHaveText('Lunch');
  });

  test('discards a timer after confirmation', async ({ page }) => {
    await launch(page, 'Reading');
    await page.getByTestId('timer-discard').click();
    await alertButton(page, 'Discard').click();
    await expect(bar(page)).toBeHidden();

    // A discarded timer leaves no history, so the task can still be deleted.
    await page.getByTestId('task-item').filter({ hasText: 'Reading' }).click();
    await expect(page.getByTestId('delete-task')).toBeVisible();
  });
});

test.describe('check-off', () => {
  test('completes in one tap and can be undone', async ({ page }) => {
    await page.goto('/tasks');
    await createTask(page, 'Brush teeth', 'check');

    await launch(page, 'Brush teeth');
    const toast = page.locator('ion-toast').filter({ hasText: 'checked off' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('ion-toast').filter({ hasText: 'Undone' })).toBeVisible();

    await page.getByTestId('task-item').filter({ hasText: 'Brush teeth' }).click();
    await expect(page.getByTestId('delete-task')).toBeVisible();
    await page.getByTestId('tab-tasks').click();

    await launch(page, 'Brush teeth');
    await expect(page.locator('ion-toast').filter({ hasText: 'checked off' })).toBeVisible();
    await page.getByTestId('task-item').filter({ hasText: 'Brush teeth' }).click();
    await expect(page.getByTestId('history-hint')).toBeVisible();
  });
});
