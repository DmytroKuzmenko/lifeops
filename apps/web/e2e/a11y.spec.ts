import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';

/** Screens to audit, reached from a demo-data start so lists are populated. */
const SCREENS: { name: string; open: (page: Page) => Promise<void> }[] = [
  { name: 'home', open: (page) => page.getByTestId('tab-home').click() },
  {
    name: 'search',
    open: async (page) => {
      await page.getByTestId('tab-home').click();
      await page.getByTestId('open-search').click();
      await page.getByTestId('search-input').locator('input').fill('re');
    },
  },
  { name: 'tasks', open: (page) => page.getByTestId('tab-tasks').click() },
  {
    name: 'task edit',
    open: async (page) => {
      await page.getByTestId('tab-tasks').click();
      await page.getByTestId('task-item').first().click();
    },
  },
  { name: 'history', open: (page) => page.getByTestId('tab-history').click() },
  {
    name: 'entry edit',
    open: async (page) => {
      await page.getByTestId('tab-history').click();
      await page.getByTestId('history-entry').first().click();
    },
  },
  { name: 'settings', open: (page) => page.getByTestId('tab-settings').click() },
  {
    name: 'home with running timer',
    open: async (page) => {
      // The Home tab remembers its stack (search was opened earlier), so go to its root.
      await page.goto('/home');
      await page.getByTestId('task-tile').filter({ hasText: 'Reading' }).click();
      await expect(page.getByTestId('timer-bar')).toBeVisible();
    },
  },
];

/** Interactive elements smaller than 44×44 CSS px on the visible page (V0-SCOPE non-functional). */
async function smallTargets(page: Page) {
  return page.evaluate(() => {
    const selector =
      'button, a[href], input:not([type=hidden]), ion-input, ion-select, ion-button, ion-tab-button, ' +
      'ion-item[button], ' +
      'ion-fab-button, ion-back-button, ion-segment-button, ion-radio, ion-toggle, [role=button]';
    return Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter((el) => !el.closest('.ion-page-hidden, [hidden], ion-toast, ion-alert'))
      .filter((el) => !el.parentElement?.closest(selector))
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0)
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ el, box }) => {
        const id =
          el.dataset['testid'] ??
          el.getAttribute('aria-label') ??
          el.textContent?.trim().slice(0, 30);
        return `${el.tagName.toLowerCase()} ${id} ${Math.round(box.width)}x${Math.round(box.height)}`;
      });
  });
}

async function audit(page: Page) {
  // Let Ionic finish page transitions so hidden pages are not mixed in.
  await page.waitForTimeout(600);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.ion-page-hidden')
    .analyze();
  return results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
    summary: v.nodes[0]?.failureSummary?.split('\n').slice(0, 2).join(' '),
  }));
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });
    // Eight screens, each with a full axe analysis.
    test.setTimeout(90_000);

    test('welcome page', async ({ page }) => {
      await page.goto('/welcome');
      expect(await audit(page)).toEqual([]);
    });

    test('main screens with demo data', async ({ page }) => {
      await page.goto('/welcome');
      await page.getByTestId('welcome-demo').click();
      await expect(page).toHaveURL(/\/home$/);
      for (const screen of SCREENS) {
        await screen.open(page);
        expect(await audit(page), screen.name).toEqual([]);
        expect(await smallTargets(page), `${screen.name}: touch targets`).toEqual([]);
      }
    });
  });
}
