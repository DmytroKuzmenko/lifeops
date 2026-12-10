import { describe, expect, it } from 'vitest';

import { DomainError } from '../src/errors';
import { archiveTask, createTask, deleteTask, restoreTask, updateTask } from '../src/task';
import { testContext } from './helpers';

function expectCode(fn: () => unknown, code: string) {
  expect(fn).toThrowError(DomainError);
  try {
    fn();
  } catch (error) {
    expect((error as DomainError).code).toBe(code);
  }
}

describe('createTask', () => {
  it('creates a task from a title with sensible defaults', () => {
    const ctx = testContext();
    const task = createTask({ title: '  Reading  ' }, ctx);

    expect(task).toEqual({
      id: 'id-1',
      userId: 'local',
      createdAt: '2026-12-10T08:00:00.000Z',
      updatedAt: '2026-12-10T08:00:00.000Z',
      deletedAt: null,
      title: 'Reading',
      aliases: [],
      defaultMode: 'timer',
      defaultDurationSeconds: null,
      isFavorite: false,
      projectId: null,
      areaId: null,
      recurrence: null,
      parameters: [],
      archivedAt: null,
    });
  });

  it('accepts all v0 fields', () => {
    const task = createTask(
      {
        title: 'Change bed linen',
        aliases: ['sheets'],
        defaultMode: 'check',
        defaultDurationSeconds: 900,
        isFavorite: true,
      },
      testContext(),
    );

    expect(task).toMatchObject({
      aliases: ['sheets'],
      defaultMode: 'check',
      defaultDurationSeconds: 900,
      isFavorite: true,
    });
  });

  it('requires a non-blank title', () => {
    expectCode(() => createTask({ title: '   ' }, testContext()), 'task.titleRequired');
  });

  it('normalizes aliases: trims, collapses spaces, drops blanks, duplicates and the title', () => {
    const task = createTask(
      {
        title: 'Watch a movie',
        aliases: [' film ', 'Film', '', 'cinema   night', 'watch a MOVIE'],
      },
      testContext(),
    );
    expect(task.aliases).toEqual(['film', 'cinema night']);
  });

  it.each([0, -60, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects default duration %s',
    (value) => {
      expectCode(
        () => createTask({ title: 'Vacuum', defaultDurationSeconds: value }, testContext()),
        'task.invalidDuration',
      );
    },
  );

  it('does not allow both a project and an area (D-021)', () => {
    expectCode(
      () => createTask({ title: 'Lesson', projectId: 'p1', areaId: 'a1' }, testContext()),
      'task.projectAndArea',
    );
  });
});

describe('updateTask', () => {
  it('applies a patch, keeps identity and bumps updatedAt', () => {
    const ctx = testContext();
    const task = createTask({ title: 'Reading' }, ctx);
    ctx.advance(60);

    const updated = updateTask(task, { title: 'Reading books', isFavorite: true }, ctx);

    expect(updated).toMatchObject({
      id: task.id,
      createdAt: task.createdAt,
      title: 'Reading books',
      isFavorite: true,
      updatedAt: '2026-12-10T08:01:00.000Z',
    });
    expect(task.title).toBe('Reading');
  });

  it('re-validates the result', () => {
    const ctx = testContext();
    const task = createTask({ title: 'Reading', projectId: 'p1' }, ctx);
    expectCode(() => updateTask(task, { title: '' }, ctx), 'task.titleRequired');
    expectCode(() => updateTask(task, { areaId: 'a1' }, ctx), 'task.projectAndArea');
  });
});

describe('archive, restore and delete', () => {
  it('archives and restores', () => {
    const ctx = testContext();
    const task = createTask({ title: 'Reading' }, ctx);
    ctx.advance(10);

    const archived = archiveTask(task, ctx);
    expect(archived.archivedAt).toBe('2026-12-10T08:00:10.000Z');
    expect(archived.updatedAt).toBe('2026-12-10T08:00:10.000Z');

    ctx.advance(10);
    const restored = restoreTask(archived, ctx);
    expect(restored.archivedAt).toBeNull();
    expect(restored.updatedAt).toBe('2026-12-10T08:00:20.000Z');
  });

  it('soft-deletes a task without history', () => {
    const ctx = testContext();
    const task = createTask({ title: 'Typo task' }, ctx);
    ctx.advance(5);

    expect(deleteTask(task, { hasExecutions: false }, ctx).deletedAt).toBe(
      '2026-12-10T08:00:05.000Z',
    );
  });

  it('refuses to delete a task with history; it can only be archived', () => {
    const ctx = testContext();
    const task = createTask({ title: 'Reading' }, ctx);
    expectCode(() => deleteTask(task, { hasExecutions: true }, ctx), 'task.hasHistory');
  });
});
