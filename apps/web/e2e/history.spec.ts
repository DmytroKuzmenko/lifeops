import { type Page, expect, test } from '@playwright/test';

// Europe/Berlin (see playwright.config.ts): 12:00 local on 10 Dec 2026.
const NOW = new Date('2026-12-10T12:00:00+01:00');

async function createTask(
  page: Page,
  title: string,
  options: { check?: boolean; minutes?: number } = {},
) {
  await page.goto('/tasks/new');
  await page.getByTestId('task-title').locator('input').fill(title);
  if (options.check) await page.getByTestId('mode-check').click();
  if (options.minutes) {
    await page.getByTestId('task-duration').locator('input').fill(String(options.minutes));
  }
  await page.getByTestId('save-task').click();
  await expect(page).toHaveURL(/\/tasks$/);
}

async function fillEntry(page: Page, date: string, start: string, end: string) {
  await page.getByTestId('entry-date').locator('input').fill(date);
  await page.getByTestId('entry-start').locator('input').fill(start);
  await page.getByTestId('entry-end').locator('input').fill(end);
}

/** Adds an entry; waits until it is saved unless a warning or error is expected instead. */
async function addEntry(
  page: Page,
  task: string,
  date: string,
  start: string,
  end: string,
  { expectSaved = true } = {},
) {
  await page.goto('/history');
  await page.getByTestId('add-entry').click();
  await expect(page).toHaveURL(/\/history\/new/);
  await page.getByTestId('entry-task').click();
  await page.locator('ion-action-sheet').getByRole('radio', { name: task }).click();
  await fillEntry(page, date, start, end);
  await page.getByTestId('save-entry').click();
  if (expectSaved) {
    await expect(page).toHaveURL(/\/history$/);
  }
}

const days = (page: Page) => page.getByTestId('history-day');
const entries = (page: Page) => page.getByTestId('history-entry');
const toast = (page: Page, text: string) => page.locator('ion-toast').filter({ hasText: text });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
  await createTask(page, 'Reading');
});

test('starts empty', async ({ page }) => {
  await page.goto('/history');
  await expect(page.getByTestId('history-empty')).toBeVisible();
});

test('adds a manual entry and shows it with its source and day total', async ({ page }) => {
  await addEntry(page, 'Reading', '2026-12-10', '09:00', '09:45');

  const today = days(page).first();
  await expect(today.getByTestId('day-label')).toHaveText('Today');
  await expect(today.getByTestId('day-total')).toHaveText('45 min manual');
  await expect(entries(page).first()).toContainText('Reading');
  await expect(entries(page).first().getByTestId('entry-time')).toHaveText('09:00–09:45');
  await expect(entries(page).first().getByTestId('entry-source')).toHaveText('Manual');
});

test('rejects an end that is not after the start, and an end in the future', async ({ page }) => {
  await addEntry(page, 'Reading', '2026-12-10', '09:00', '09:00', { expectSaved: false });
  await expect(toast(page, 'The end must be after the start.')).toBeVisible();
  await expect(page).toHaveURL(/\/history\/new/);

  await fillEntry(page, '2026-12-10', '11:00', '13:00');
  await page.getByTestId('save-entry').click();
  await expect(toast(page, 'The end cannot be in the future.')).toBeVisible();
  await expect(page).toHaveURL(/\/history\/new/);
});

test('an end before the start means the next day, split across both days', async ({ page }) => {
  await page.goto('/history/new');
  await page.getByTestId('entry-task').click();
  await page.locator('ion-action-sheet').getByRole('radio', { name: 'Reading' }).click();
  await fillEntry(page, '2026-12-09', '23:30', '00:30');
  await expect(page.getByTestId('entry-next-day')).toBeVisible();
  await page.getByTestId('save-entry').click();

  await expect(days(page)).toHaveCount(2);
  await expect(days(page).nth(0).getByTestId('day-total')).toHaveText('30 min manual');
  await expect(days(page).nth(1).getByTestId('day-label')).toHaveText('Yesterday');
  await expect(days(page).nth(1).getByTestId('day-total')).toHaveText('30 min manual');
});

test('warns about overlaps and counts overlapping time once', async ({ page }) => {
  await createTask(page, 'Lunch');
  await addEntry(page, 'Reading', '2026-12-10', '09:00', '10:00');
  await addEntry(page, 'Lunch', '2026-12-10', '09:30', '10:30', { expectSaved: false });

  const alert = page.locator('ion-alert').last();
  await expect(alert).toContainText('overlaps with: Reading');
  await alert.getByRole('button', { name: 'Save anyway' }).click();

  await expect(entries(page)).toHaveCount(2);
  await expect(days(page).first().getByTestId('day-total')).toHaveText('1 h 30 min manual');
});

test('editing a timer entry turns it into manual time', async ({ page }) => {
  await page
    .getByTestId('task-item')
    .filter({ hasText: 'Reading' })
    .getByTestId('launch-task')
    .click();
  await expect(page.getByTestId('timer-bar')).toBeVisible();
  await page.clock.fastForward('20:00');
  await page.getByTestId('timer-stop').click();

  await page.getByTestId('tab-history').click();
  await expect(entries(page).first().getByTestId('entry-source')).toHaveText('Timer');
  await expect(entries(page).first().getByTestId('entry-time')).toHaveText('12:00–12:20');

  await entries(page).first().click();
  await expect(page.getByTestId('entry-segment-source')).toHaveText('Timer');
  await page.getByTestId('entry-end').locator('input').fill('12:10');
  await page.getByTestId('save-entry').click();

  await expect(entries(page).first().getByTestId('entry-source')).toHaveText('Manual');
  await expect(entries(page).first().getByTestId('entry-duration')).toHaveText('10 min');
});

test('deletes an entry after confirmation', async ({ page }) => {
  await addEntry(page, 'Reading', '2026-12-10', '09:00', '09:30');
  await entries(page).first().click();
  await page.getByTestId('delete-entry').click();
  await page.locator('ion-alert').last().getByRole('button', { name: 'Delete' }).click();

  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByTestId('history-empty')).toBeVisible();
});

test('shows check-offs with their estimate', async ({ page }) => {
  await createTask(page, 'Change bed linen', { check: true, minutes: 15 });
  await page
    .getByTestId('task-item')
    .filter({ hasText: 'Change bed linen' })
    .getByTestId('launch-task')
    .click();
  await expect(toast(page, 'checked off')).toBeVisible();

  await page.getByTestId('tab-history').click();
  await expect(entries(page).first().getByTestId('entry-time')).toHaveText('Checked off at 12:00');
  await expect(entries(page).first().getByTestId('entry-duration')).toHaveText('~15 min');
  await expect(entries(page).first().getByTestId('entry-source')).toHaveText('Estimated');
  await expect(days(page).first().getByTestId('day-total')).toHaveText('15 min estimated');
});

test('long press on a home tile offers a manual entry for that task', async ({ page }) => {
  await page.goto('/tasks');
  await page.getByTestId('task-item').filter({ hasText: 'Reading' }).click();
  await page.getByTestId('task-favorite').click();
  await page.getByTestId('save-task').click();
  await page.getByTestId('tab-home').click();

  await page.getByTestId('task-tile').filter({ hasText: 'Reading' }).dispatchEvent('contextmenu');
  await page.locator('ion-action-sheet').getByRole('button', { name: 'Add manual entry' }).click();

  await expect(page).toHaveURL(/\/history\/new\?taskId=/);
  await expect(page.getByTestId('entry-task')).toContainText('Reading');
});
