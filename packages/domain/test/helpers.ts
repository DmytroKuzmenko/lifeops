import type { DomainContext, Execution, Instant, Task } from '../src/types';

export interface TestContext extends DomainContext {
  /** Moves the clock forward. */
  advance(seconds: number): void;
  /** Sets the clock to an exact instant. */
  set(instant: Instant): void;
}

/** Deterministic context: controllable clock and sequential ids. */
export function testContext(start: Instant = '2026-12-10T08:00:00.000Z'): TestContext {
  let nowMs = Date.parse(start);
  let counter = 0;
  return {
    userId: 'local',
    now: () => new Date(nowMs).toISOString(),
    newId: () => `id-${++counter}`,
    advance: (seconds) => {
      nowMs += seconds * 1000;
    },
    set: (instant) => {
      nowMs = Date.parse(instant);
    },
  };
}

const BASE = {
  userId: 'local',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deletedAt: null,
};

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    ...BASE,
    id: 'task-1',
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
    ...overrides,
  };
}

/** A completed execution made of closed segments given as [start, end, source?] tuples. */
export function makeExecution(overrides: Partial<Execution> = {}): Execution {
  return {
    ...BASE,
    id: 'exec-1',
    taskId: 'task-1',
    status: 'completed',
    segments: [],
    completedAt: null,
    estimatedSeconds: null,
    parameterValues: {},
    note: null,
    ...overrides,
  };
}

export function timed(
  id: string,
  taskId: string,
  ...intervals: [Instant, Instant, ('timer' | 'manual' | 'reconstructed')?][]
): Execution {
  const segments = intervals.map(([start, end, source]) => ({
    start,
    end,
    source: source ?? ('timer' as const),
  }));
  return makeExecution({
    id,
    taskId,
    segments,
    completedAt: segments.at(-1)?.end ?? null,
  });
}

export function checkedOff(
  id: string,
  taskId: string,
  completedAt: Instant,
  estimatedSeconds: number | null,
): Execution {
  return makeExecution({ id, taskId, completedAt, estimatedSeconds });
}
