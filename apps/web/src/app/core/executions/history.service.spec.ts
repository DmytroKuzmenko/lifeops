import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LifeOpsDb } from '../data/lifeops-db';
import { execution, fixedContext, testDb } from '../data/testing';
import { DOMAIN_CONTEXT } from '../data/domain-context';
import { LIFEOPS_DB } from '../data/tokens';
import { HistoryService } from './history.service';

let db: LifeOpsDb;
let history: HistoryService;

beforeEach(async () => {
  db = testDb();
  await db.settings.put({
    id: 'settings',
    locale: 'en',
    timeZone: 'Europe/Berlin',
    defaultHorizonDays: 3,
    onboardingCompleted: true,
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: fixedContext() },
    ],
  });
  history = TestBed.inject(HistoryService);
});

afterEach(async () => {
  TestBed.resetTestingModule();
  await db.delete();
});

describe('HistoryService', () => {
  it('groups executions by day in the settings time zone and summarizes each day', async () => {
    await db.executions.bulkPut([
      execution('morning', 't', {
        segments: [
          { start: '2026-12-10T08:00:00.000Z', end: '2026-12-10T09:00:00.000Z', source: 'timer' },
        ],
      }),
      // 23:30–00:30 Berlin, Dec 9 → Dec 10
      execution('late', 't', {
        segments: [
          { start: '2026-12-09T22:30:00.000Z', end: '2026-12-09T23:30:00.000Z', source: 'manual' },
        ],
        completedAt: '2026-12-09T23:30:00.000Z',
      }),
    ]);

    await vi.waitFor(() =>
      expect(history.days().map((d) => d.date)).toEqual(['2026-12-10', '2026-12-09']),
    );
    expect(history.timeZone()).toBe('Europe/Berlin');
    expect(history.summary('2026-12-10').seconds).toMatchObject({ timer: 3600, manual: 1800 });
    expect(history.summary('2026-12-09').seconds.manual).toBe(1800);
  });

  it('shows a day reached only by time crossing midnight, without entries', async () => {
    await db.executions.put(
      execution('late', 't', {
        segments: [
          { start: '2026-12-09T22:30:00.000Z', end: '2026-12-09T23:30:00.000Z', source: 'manual' },
        ],
        completedAt: '2026-12-09T23:30:00.000Z',
      }),
    );

    await vi.waitFor(() => expect(history.days()).toHaveLength(2));
    expect(history.days().map((d) => [d.date, d.executions.length])).toEqual([
      ['2026-12-10', 0],
      ['2026-12-09', 1],
    ]);
  });
});
