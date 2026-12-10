import type { DomainContext, Execution, Task } from '@lifeops/domain';

import { LifeOpsDb } from './lifeops-db';

let counter = 0;

/** A fresh, isolated IndexedDB database per test. */
export function testDb(): LifeOpsDb {
  return new LifeOpsDb(`lifeops-test-${Date.now()}-${++counter}`);
}

export function fixedContext(now = '2026-12-10T12:00:00.000Z'): DomainContext {
  let id = 0;
  return { userId: 'local', now: () => now, newId: () => `gen-${++id}` };
}

const BASE = {
  userId: 'local',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deletedAt: null,
};

export function task(id: string, overrides: Partial<Task> = {}): Task {
  return {
    ...BASE,
    id,
    title: `Task ${id}`,
    aliases: [],
    defaultMode: 'timer',
    defaultDurationSeconds: null,
    isFavorite: false,
    projectId: null,
    areaId: null,
    recurrence: null,
    parameters: [],
    archivedAt: null,
    ...overrides,
  };
}

export function execution(
  id: string,
  taskId: string,
  overrides: Partial<Execution> = {},
): Execution {
  return {
    ...BASE,
    id,
    taskId,
    status: 'completed',
    segments: [
      { start: '2026-12-10T08:00:00.000Z', end: '2026-12-10T09:00:00.000Z', source: 'timer' },
    ],
    completedAt: '2026-12-10T09:00:00.000Z',
    estimatedSeconds: null,
    parameterValues: {},
    note: null,
    ...overrides,
  };
}
