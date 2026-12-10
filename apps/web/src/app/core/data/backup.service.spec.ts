import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DomainError } from '@lifeops/domain';

import { BackupService } from './backup.service';
import { DOMAIN_CONTEXT } from './domain-context';
import type { LifeOpsDb } from './lifeops-db';
import { LIFEOPS_DB } from './tokens';
import { execution, fixedContext, task, testDb } from './testing';

let db: LifeOpsDb;
let backup: BackupService;

beforeEach(() => {
  db = testDb();
  TestBed.configureTestingModule({
    providers: [
      { provide: LIFEOPS_DB, useValue: db },
      { provide: DOMAIN_CONTEXT, useValue: fixedContext() },
    ],
  });
  backup = TestBed.inject(BackupService);
});

afterEach(async () => {
  await db.delete();
});

async function seed() {
  await db.tasks.bulkPut([task('a'), task('deleted', { deletedAt: '2026-12-05T00:00:00.000Z' })]);
  await db.executions.bulkPut([execution('e1', 'a')]);
}

describe('BackupService', () => {
  it('round-trips: export → reset → import restores identical data', async () => {
    await seed();
    const before = await backup.readAll();
    const { fileName, json } = await backup.exportJson();
    expect(fileName).toBe('lifeops-export-2026-12-10.json');

    await backup.importSnapshot({ ...before, tasks: [], executions: [] }, 'replace');
    expect(await backup.isEmpty()).toBe(true);

    const parsed = await backup.parseFile(new Blob([json], { type: 'application/json' }));
    await backup.importSnapshot(parsed, 'replace');

    const after = await backup.readAll();
    expect(sortById(after.tasks)).toEqual(sortById(before.tasks));
    expect(after.executions).toEqual(before.executions);
  });

  it('merges by updatedAt without dropping local records', async () => {
    await seed();
    await backup.importSnapshot(
      {
        areas: [],
        projects: [],
        tasks: [
          task('a', { title: 'Newer from file', updatedAt: '2026-12-09T00:00:00.000Z' }),
          task('b'),
        ],
        executions: [],
        settings: null,
      },
      'merge',
    );

    const tasks = sortById((await backup.readAll()).tasks);
    expect(tasks.map((t) => [t.id, t.title])).toEqual([
      ['a', 'Newer from file'],
      ['b', 'Task b'],
      ['deleted', 'Task deleted'],
    ]);
  });

  it('rejects a file that is not JSON', async () => {
    await expect(backup.parseFile(new Blob(['not json']))).rejects.toSatisfy(
      (error: unknown) => error instanceof DomainError && error.code === 'import.invalidFile',
    );
  });

  it('reports an empty database', async () => {
    expect(await backup.isEmpty()).toBe(true);
    await seed();
    expect(await backup.isEmpty()).toBe(false);
  });
});

function sortById<T extends { id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.id.localeCompare(b.id));
}
