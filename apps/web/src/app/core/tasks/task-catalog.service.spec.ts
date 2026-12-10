import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DomainError } from '@lifeops/domain';

import { DOMAIN_CONTEXT } from '../data/domain-context';
import type { LifeOpsDb } from '../data/lifeops-db';
import { execution, fixedContext, testDb } from '../data/testing';
import { LIFEOPS_DB } from '../data/tokens';
import { TaskCatalogService } from './task-catalog.service';

let db: LifeOpsDb;
let catalog: TaskCatalogService;

beforeEach(() => {
  db = testDb();
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: fixedContext() },
    ],
  });
  catalog = TestBed.inject(TaskCatalogService);
});

afterEach(async () => {
  TestBed.resetTestingModule();
  await db.delete();
});

const titles = (tasks: { title: string }[]) => tasks.map((t) => t.title);

describe('TaskCatalogService', () => {
  it('starts loading and then exposes an empty catalog', async () => {
    await vi.waitFor(() => expect(catalog.loaded()).toBe(true));
    expect(catalog.active()).toEqual([]);
    expect(catalog.archived()).toEqual([]);
  });

  it('creates tasks with defaults and lists them alphabetically', async () => {
    const created = await catalog.create({ title: 'Reading' });
    await catalog.create({ title: 'Brush teeth', defaultMode: 'check' });

    expect(created).toMatchObject({ defaultMode: 'timer', aliases: [], isFavorite: false });
    await vi.waitFor(() => expect(titles(catalog.active())).toEqual(['Brush teeth', 'Reading']));
    expect(catalog.byId(created.id)()?.title).toBe('Reading');
  });

  it('updates a task', async () => {
    const task = await catalog.create({ title: 'Reading' });
    await catalog.update(task.id, { title: 'Reading books', isFavorite: true, aliases: ['books'] });

    await vi.waitFor(() =>
      expect(catalog.active()[0]).toMatchObject({
        title: 'Reading books',
        isFavorite: true,
        aliases: ['books'],
      }),
    );
  });

  it('archives and restores', async () => {
    const task = await catalog.create({ title: 'Reading' });
    await catalog.archive(task.id);
    await vi.waitFor(() => expect(titles(catalog.archived())).toEqual(['Reading']));
    expect(catalog.active()).toEqual([]);

    await catalog.restore(task.id);
    await vi.waitFor(() => expect(titles(catalog.active())).toEqual(['Reading']));
  });

  it('deletes a task without history', async () => {
    const task = await catalog.create({ title: 'Typo' });
    expect(await catalog.canDelete(task.id)).toBe(true);

    await catalog.remove(task.id);
    await vi.waitFor(() => expect(catalog.active()).toEqual([]));
    expect(catalog.byId(task.id)()).toBeUndefined();
  });

  it('refuses to delete a task with history', async () => {
    const task = await catalog.create({ title: 'Reading' });
    await db.executions.put(execution('e1', task.id));

    expect(await catalog.canDelete(task.id)).toBe(false);
    await expect(catalog.remove(task.id)).rejects.toSatisfy(
      (error: unknown) => error instanceof DomainError && error.code === 'task.hasHistory',
    );
  });

  it('rejects invalid input with domain error codes', async () => {
    await expect(catalog.create({ title: '  ' })).rejects.toSatisfy(
      (error: unknown) => error instanceof DomainError && error.code === 'task.titleRequired',
    );
  });

  it('filters active tasks with the domain search once the query has 2 characters', async () => {
    await catalog.create({ title: 'Reading' });
    await catalog.create({ title: 'Watch a movie', aliases: ['film'] });
    await vi.waitFor(() => expect(catalog.active()).toHaveLength(2));

    expect(titles(catalog.filter(''))).toEqual(['Reading', 'Watch a movie']);
    expect(titles(catalog.filter('f'))).toEqual(['Reading', 'Watch a movie']);
    expect(titles(catalog.filter('film'))).toEqual(['Watch a movie']);
    expect(titles(catalog.filter('redaing'))).toEqual(['Reading']);
  });
});
