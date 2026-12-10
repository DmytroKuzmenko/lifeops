import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DomainError, type DomainContext } from '@lifeops/domain';

import { DOMAIN_CONTEXT } from '../data/domain-context';
import type { LifeOpsDb } from '../data/lifeops-db';
import { execution, task, testDb } from '../data/testing';
import { LIFEOPS_DB } from '../data/tokens';
import { ActivityService } from './activity.service';

let db: LifeOpsDb;
let activity: ActivityService;
const ctx: DomainContext = {
  userId: 'local',
  now: () => '2026-12-10T20:00:00.000Z',
  newId: () => 'new-id',
};

beforeEach(async () => {
  db = testDb();
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: ctx },
    ],
  });
  activity = TestBed.inject(ActivityService);
  await db.tasks.put(task('reading', { title: 'Reading' }));
});

afterEach(async () => {
  TestBed.resetTestingModule();
  await db.delete();
});

const isCode = (code: string) => (error: unknown) =>
  error instanceof DomainError && error.code === code;

describe('manual entry', () => {
  it('prepares a manual execution without saving it, then saves', async () => {
    const draft = await activity.prepareManual('reading', {
      start: '2026-12-10T09:00:00.000Z',
      end: '2026-12-10T09:45:00.000Z',
    });
    expect(draft.segments).toEqual([
      { start: '2026-12-10T09:00:00.000Z', end: '2026-12-10T09:45:00.000Z', source: 'manual' },
    ]);
    expect(await db.executions.count()).toBe(0);

    await activity.save(draft);
    expect(await db.executions.count()).toBe(1);
  });

  it('rejects invalid intervals with domain codes', async () => {
    await expect(
      activity.prepareManual('reading', {
        start: '2026-12-10T10:00:00.000Z',
        end: '2026-12-10T09:00:00.000Z',
      }),
    ).rejects.toSatisfy(isCode('segment.endBeforeStart'));
    await expect(
      activity.prepareManual('reading', {
        start: '2026-12-10T19:00:00.000Z',
        end: '2026-12-10T21:00:00.000Z',
      }),
    ).rejects.toSatisfy(isCode('segment.inFuture'));
  });

  it('reports overlaps with other executions', async () => {
    await db.executions.put(execution('existing', 'reading'));
    const draft = await activity.prepareManual('reading', {
      start: '2026-12-10T08:30:00.000Z',
      end: '2026-12-10T10:00:00.000Z',
    });
    expect((await activity.overlapsWith(draft)).map((e) => e.id)).toEqual(['existing']);
  });
});

describe('editing and deleting', () => {
  it('edits segments by their original position and marks them manual', async () => {
    await db.executions.put(
      execution('e1', 'reading', {
        segments: [
          { start: '2026-12-10T08:00:00.000Z', end: '2026-12-10T09:00:00.000Z', source: 'timer' },
          { start: '2026-12-10T10:00:00.000Z', end: '2026-12-10T11:00:00.000Z', source: 'timer' },
        ],
        completedAt: '2026-12-10T11:00:00.000Z',
      }),
    );

    const draft = await activity.prepareEdit('e1', [
      { index: 0, start: '2026-12-10T07:30:00.000Z', end: '2026-12-10T09:00:00.000Z' },
      { index: 1, start: '2026-12-10T10:00:00.000Z', end: '2026-12-10T11:00:00.000Z' },
    ]);

    expect(draft.segments.map((s) => s.source)).toEqual(['manual', 'timer']);
    expect(draft.segments[0]?.start).toBe('2026-12-10T07:30:00.000Z');
  });

  it('deletes a completed execution', async () => {
    await db.executions.put(execution('e1', 'reading'));
    await activity.remove('e1');
    expect((await db.executions.get('e1'))?.deletedAt).toBe('2026-12-10T20:00:00.000Z');
  });
});
