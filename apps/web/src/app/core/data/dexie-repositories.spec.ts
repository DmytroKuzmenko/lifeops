import { afterEach, describe, expect, it } from 'vitest';

import type { Settings } from '@lifeops/domain';

import {
  DexieExecutionRepository,
  DexieSettingsRepository,
  DexieSnapshotStore,
  DexieTaskRepository,
} from './dexie-repositories';
import type { LifeOpsDb } from './lifeops-db';
import { execution, task, testDb } from './testing';

const settings: Settings = {
  locale: 'de',
  timeZone: 'Europe/Berlin',
  defaultHorizonDays: 3,
  onboardingCompleted: true,
};

let db: LifeOpsDb;
afterEach(async () => {
  await db?.delete();
});

describe('DexieTaskRepository', () => {
  it('saves, reads and lists live tasks only', async () => {
    db = testDb();
    const repo = new DexieTaskRepository(db);
    await repo.save(task('a'));
    await repo.save(task('b', { deletedAt: '2026-12-05T00:00:00.000Z' }));
    await repo.save(task('a', { title: 'Renamed' }));

    expect((await repo.list()).map((t) => [t.id, t.title])).toEqual([['a', 'Renamed']]);
    expect(await repo.get('a')).toMatchObject({ title: 'Renamed' });
    expect(await repo.get('b')).toBeUndefined();
    expect(await repo.get('missing')).toBeUndefined();
  });
});

describe('DexieExecutionRepository', () => {
  it('finds the open execution and ignores deleted ones', async () => {
    db = testDb();
    const repo = new DexieExecutionRepository(db);
    expect(await repo.getOpen()).toBeNull();

    await repo.save(
      execution('done', 't1'),
      execution('discarded', 't1', { status: 'running', deletedAt: '2026-12-10T08:01:00.000Z' }),
      execution('open', 't2', { status: 'paused' }),
    );

    expect((await repo.getOpen())?.id).toBe('open');
    expect((await repo.list()).map((e) => e.id).sort()).toEqual(['done', 'open']);
    expect((await repo.listByTask('t1')).map((e) => e.id)).toEqual(['done']);
    expect((await repo.get('done'))?.id).toBe('done');
    expect(await repo.get('discarded')).toBeUndefined();
  });

  it('knows whether a task has history', async () => {
    db = testDb();
    const repo = new DexieExecutionRepository(db);
    await repo.save(
      execution('e1', 'with-history'),
      execution('e2', 'only-deleted', { deletedAt: '2026-12-10T10:00:00.000Z' }),
    );

    expect(await repo.hasExecutions('with-history')).toBe(true);
    expect(await repo.hasExecutions('only-deleted')).toBe(false);
    expect(await repo.hasExecutions('none')).toBe(false);
  });
});

describe('DexieSettingsRepository', () => {
  it('returns null until settings are saved', async () => {
    db = testDb();
    const repo = new DexieSettingsRepository(db);
    expect(await repo.get()).toBeNull();

    await repo.save(settings);
    expect(await repo.get()).toEqual(settings);
  });
});

describe('DexieSnapshotStore', () => {
  it('reads everything including soft-deleted records, and replaces atomically', async () => {
    db = testDb();
    const store = new DexieSnapshotStore(db);
    await new DexieTaskRepository(db).save(task('old'));

    const snapshot = {
      areas: [],
      projects: [],
      tasks: [task('a'), task('gone', { deletedAt: '2026-12-05T00:00:00.000Z' })],
      executions: [execution('e1', 'a')],
      settings,
    };
    await store.replace(snapshot);

    const read = await store.read();
    expect(read.tasks.map((t) => t.id).sort()).toEqual(['a', 'gone']);
    expect(read).toEqual({ ...snapshot, tasks: expect.arrayContaining(snapshot.tasks) });

    await store.replace({ ...snapshot, settings: null });
    expect((await store.read()).settings).toBeNull();
  });
});
