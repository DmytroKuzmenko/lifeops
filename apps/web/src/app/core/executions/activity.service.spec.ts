import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DomainError, type DomainContext } from '@lifeops/domain';

import { DOMAIN_CONTEXT } from '../data/domain-context';
import type { LifeOpsDb } from '../data/lifeops-db';
import { task, testDb } from '../data/testing';
import { LIFEOPS_DB } from '../data/tokens';
import { ActivityService } from './activity.service';

let db: LifeOpsDb;
let clockMs: number;
let ids: number;
const ctx: DomainContext = {
  userId: 'local',
  now: () => new Date(clockMs).toISOString(),
  newId: () => `x-${++ids}`,
};

function makeService(): ActivityService {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: ctx },
    ],
  });
  return TestBed.inject(ActivityService);
}

const advance = (seconds: number) => (clockMs += seconds * 1000);

beforeEach(async () => {
  db = testDb();
  clockMs = Date.parse('2026-12-10T08:00:00.000Z');
  ids = 0;
  await db.tasks.bulkPut([
    task('reading', { title: 'Reading' }),
    task('linen', { title: 'Change bed linen', defaultMode: 'check', defaultDurationSeconds: 900 }),
  ]);
});

afterEach(async () => {
  TestBed.resetTestingModule();
  await db.delete();
});

describe('ActivityService', () => {
  it('starts a timer and exposes it as the open execution', async () => {
    const activity = makeService();
    await activity.start('reading');

    await vi.waitFor(() => expect(activity.open()?.status).toBe('running'));
    expect(activity.open()?.taskId).toBe('reading');
  });

  it('pauses, resumes and stops; elapsed time excludes the pause', async () => {
    const activity = makeService();
    await activity.start('reading');
    advance(600);
    await activity.pause();
    advance(300);
    await activity.resume();
    advance(60);

    await vi.waitFor(() => expect(activity.open()?.segments).toHaveLength(2));
    expect(activity.elapsedSeconds(clockMs)).toBe(660);

    const stopped = await activity.stop();
    expect(stopped.status).toBe('completed');
    await vi.waitFor(() => expect(activity.open()).toBeNull());
    expect(await db.executions.count()).toBe(1);
  });

  it('finds a running timer again after a restart', async () => {
    await makeService().start('reading');
    advance(42);

    const afterReload = makeService();
    await vi.waitFor(() => expect(afterReload.open()?.taskId).toBe('reading'));
    expect(afterReload.elapsedSeconds(clockMs)).toBe(42);
  });

  it('refuses a second start and switches only when asked', async () => {
    const activity = makeService();
    await activity.start('reading');
    advance(300);

    await expect(activity.start('linen')).rejects.toSatisfy(
      (error: unknown) => error instanceof DomainError && error.code === 'execution.alreadyOpen',
    );

    const { stopped, started } = await activity.switchTo('linen');
    expect(stopped?.taskId).toBe('reading');
    expect(stopped?.status).toBe('completed');
    expect(started.taskId).toBe('linen');
    await vi.waitFor(() => expect(activity.open()?.taskId).toBe('linen'));
  });

  it('discards an accidental start', async () => {
    const activity = makeService();
    await activity.start('reading');
    await activity.discard();

    await vi.waitFor(() => expect(activity.open()).toBeNull());
    expect((await db.executions.toArray())[0]?.deletedAt).not.toBeNull();
  });

  it('checks off with an estimate and can undo it', async () => {
    const activity = makeService();
    const done = await activity.checkOff('linen');
    expect(done).toMatchObject({ status: 'completed', segments: [], estimatedSeconds: 900 });

    await activity.undo(done.id);
    expect((await db.executions.get(done.id))?.deletedAt).not.toBeNull();
  });

  it('fails clearly for an unknown task', async () => {
    await expect(makeService().start('missing')).rejects.toThrow('missing');
  });
});
