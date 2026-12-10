import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LifeOpsDb } from '../data/lifeops-db';
import { execution, fixedContext, task, testDb } from '../data/testing';
import { DOMAIN_CONTEXT } from '../data/domain-context';
import { LIFEOPS_DB } from '../data/tokens';
import { LaunchpadService } from './launchpad.service';

let db: LifeOpsDb;
let launchpad: LaunchpadService;

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const done = (id: string, taskId: string, daysAgo: number) =>
  execution(id, taskId, { segments: [], completedAt: ago(daysAgo), estimatedSeconds: null });

beforeEach(() => {
  db = testDb();
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: fixedContext() },
    ],
  });
  launchpad = TestBed.inject(LaunchpadService);
});

afterEach(async () => {
  TestBed.resetTestingModule();
  await db.delete();
});

const titles = (tasks: { title: string }[]) => tasks.map((t) => t.title);

describe('LaunchpadService', () => {
  it('reports an empty catalog', async () => {
    await vi.waitFor(() => expect(launchpad.loaded()).toBe(true));
    expect(launchpad.isCatalogEmpty()).toBe(true);
  });

  it('lists favorites alphabetically, excluding archived ones', async () => {
    await db.tasks.bulkPut([
      task('b', { title: 'Brush teeth', isFavorite: true }),
      task('a', { title: 'Reading', isFavorite: true }),
      task('x', { title: 'Archived fav', isFavorite: true, archivedAt: ago(1) }),
      task('n', { title: 'Not a favorite' }),
    ]);
    await vi.waitFor(() =>
      expect(titles(launchpad.favorites())).toEqual(['Brush teeth', 'Reading']),
    );
    expect(launchpad.isCatalogEmpty()).toBe(false);
  });

  it('lists recent and frequent non-favorites by usage, at most 8', async () => {
    const tasks = Array.from({ length: 10 }, (_, i) => task(`t${i}`, { title: `Task ${i}` }));
    tasks.push(task('fav', { title: 'Favorite', isFavorite: true }));
    await db.tasks.bulkPut(tasks);
    await db.executions.bulkPut([
      ...Array.from({ length: 10 }, (_, i) => done(`e${i}`, `t${i}`, i + 1)),
      done('e-often-1', 't9', 0.5),
      done('e-often-2', 't9', 0.6),
      done('e-fav', 'fav', 0.1),
    ]);

    await vi.waitFor(() => expect(launchpad.recent()).toHaveLength(8));
    expect(launchpad.recent()[0]?.title).toBe('Task 9');
    expect(titles(launchpad.recent())).not.toContain('Favorite');
    expect(titles(launchpad.recent())).not.toContain('Task 8');
  });

  it('searches with usage-aware ranking', async () => {
    await db.tasks.bulkPut([
      task('legs', { title: 'Workout legs' }),
      task('arms', { title: 'Workout arms' }),
    ]);
    await db.executions.bulkPut([done('e1', 'arms', 1), done('e2', 'arms', 2)]);

    await vi.waitFor(() => expect(launchpad.search('workout')).toHaveLength(2));
    expect(titles(launchpad.search('workout'))).toEqual(['Workout arms', 'Workout legs']);
    expect(launchpad.search('w')).toEqual([]);
  });
});
