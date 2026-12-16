import { TestBed } from '@angular/core/testing';
import { Router, type UrlTree } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BackupService } from '../data/backup.service';
import { DOMAIN_CONTEXT } from '../data/domain-context';
import type { LifeOpsDb } from '../data/lifeops-db';
import { execution, fixedContext, task, testDb } from '../data/testing';
import { LIFEOPS_DB } from '../data/tokens';
import { onboardingGuard } from '../settings/onboarding.guard';
import { SettingsService } from '../settings/settings.service';
import { DemoService } from './demo.service';

let db: LifeOpsDb;

beforeEach(() => {
  db = testDb();
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: fixedContext() },
    ],
  });
});

afterEach(async () => {
  TestBed.resetTestingModule();
  await db.delete();
});

describe('DemoService', () => {
  it('loads demo data next to real data and removes only the demo records', async () => {
    await db.tasks.put(task('mine', { title: 'My task' }));
    await db.executions.put(execution('my-entry', 'mine'));
    const demo = TestBed.inject(DemoService);

    await demo.load('en');
    expect(await db.tasks.count()).toBeGreaterThan(10);
    await vi.waitFor(() => expect(demo.hasDemo()).toBe(true));

    await demo.remove();
    expect((await db.tasks.toArray()).map((t) => t.id)).toEqual(['mine']);
    expect((await db.executions.toArray()).map((e) => e.id)).toEqual(['my-entry']);
    await vi.waitFor(() => expect(demo.hasDemo()).toBe(false));
  });
});

describe('BackupService.eraseAll', () => {
  it('removes all records but keeps the settings', async () => {
    await TestBed.inject(SettingsService).update({ locale: 'de' });
    await db.tasks.put(task('a'));
    await db.executions.put(execution('e', 'a'));

    await TestBed.inject(BackupService).eraseAll();

    expect(await db.tasks.count()).toBe(0);
    expect(await db.executions.count()).toBe(0);
    expect((await db.settings.toArray())[0]?.locale).toBe('de');
  });
});

describe('onboardingGuard', () => {
  const run = () =>
    TestBed.runInInjectionContext(() => onboardingGuard({} as never, {} as never)) as Promise<
      boolean | UrlTree
    >;
  const welcome = () =>
    TestBed.inject(Router).serializeUrl(TestBed.inject(Router).parseUrl('/welcome'));

  it('sends a brand-new user to the welcome page', async () => {
    const result = await run();
    expect(typeof result === 'boolean' ? result : TestBed.inject(Router).serializeUrl(result)).toBe(
      welcome(),
    );
  });

  it('lets the user in once onboarding is completed', async () => {
    await TestBed.inject(SettingsService).completeOnboarding();
    expect(await run()).toBe(true);
  });

  it('does not ask existing users who already have data', async () => {
    await db.tasks.put(task('a'));
    expect(await run()).toBe(true);
  });
});
