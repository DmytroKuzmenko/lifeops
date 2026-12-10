import { DomainError } from './errors';
import { toInstant, toMs } from './instant';
import type { DomainContext, Execution, Instant, Segment, Task } from './types';

/** A closed interval given as instants, e.g. from a manual-entry form. */
export interface IntervalInput {
  start: Instant;
  end: Instant;
}

/** An execution counts as open while it is running or paused (D-019). */
export function isOpen(execution: Execution): boolean {
  return execution.deletedAt === null && execution.status !== 'completed';
}

/**
 * Starts a timer for `task`. `openExecution` is the user's currently open execution, if any;
 * starting while one is open is refused, so the UI must ask the user first (see `switchExecution`).
 */
export function startExecution(
  task: Task,
  openExecution: Execution | null,
  ctx: DomainContext,
): Execution {
  assertActive(task);
  if (openExecution && isOpen(openExecution)) {
    throw new DomainError('execution.alreadyOpen', 'Another execution is already open.');
  }
  const now = ctx.now();
  return {
    ...newExecution(task, ctx, now),
    status: 'running',
    segments: [{ start: now, end: null, source: 'timer' }],
  };
}

export function pauseExecution(execution: Execution, ctx: DomainContext): Execution {
  assertStatus(execution, 'running');
  const now = ctx.now();
  return {
    ...execution,
    status: 'paused',
    segments: closeOpenSegment(execution.segments, now),
    updatedAt: now,
  };
}

export function resumeExecution(execution: Execution, ctx: DomainContext): Execution {
  assertStatus(execution, 'paused');
  const now = ctx.now();
  return {
    ...execution,
    status: 'running',
    segments: [...execution.segments, { start: now, end: null, source: 'timer' }],
    updatedAt: now,
  };
}

/**
 * Completes a running or paused execution. The completion instant is the end of the last
 * segment: the moment the activity actually stopped, not when the user pressed Stop.
 */
export function stopExecution(execution: Execution, ctx: DomainContext): Execution {
  if (!isOpen(execution)) {
    throw invalidTransition(execution, 'stop');
  }
  const now = ctx.now();
  const segments = closeOpenSegment(execution.segments, now);
  return {
    ...execution,
    status: 'completed',
    segments,
    completedAt: segments.at(-1)?.end ?? now,
    updatedAt: now,
  };
}

/** Throws away an open execution, e.g. after an accidental start. */
export function discardExecution(execution: Execution, ctx: DomainContext): Execution {
  if (!isOpen(execution)) {
    throw invalidTransition(execution, 'discard');
  }
  return softDelete(execution, ctx);
}

/** Deletes a completed execution from history. */
export function deleteExecution(execution: Execution, ctx: DomainContext): Execution {
  if (execution.status !== 'completed') {
    throw invalidTransition(execution, 'delete');
  }
  return softDelete(execution, ctx);
}

/** Stops the open execution (if any) and starts `task`, as confirmed by the user. */
export function switchExecution(
  openExecution: Execution | null,
  task: Task,
  ctx: DomainContext,
): { stopped: Execution | null; started: Execution } {
  const stopped = openExecution && isOpen(openExecution) ? stopExecution(openExecution, ctx) : null;
  return { stopped, started: startExecution(task, null, ctx) };
}

/** Completes a task without recorded time, snapshotting its default duration as an estimate (D-017). */
export function checkOff(task: Task, ctx: DomainContext): Execution {
  assertActive(task);
  const now = ctx.now();
  return {
    ...newExecution(task, ctx, now),
    status: 'completed',
    completedAt: now,
    estimatedSeconds: task.defaultDurationSeconds,
  };
}

/** Records a past activity the user forgot to time (D-023). */
export function createManualExecution(
  task: Task,
  interval: IntervalInput,
  ctx: DomainContext,
): Execution {
  const now = ctx.now();
  const segment = validInterval(interval, now);
  return {
    ...newExecution(task, ctx, now),
    status: 'completed',
    segments: [{ ...segment, source: 'manual' }],
    completedAt: segment.end,
  };
}

/** Changes the times of a closed segment; a changed segment becomes `manual` (D-023). */
export function editSegment(
  execution: Execution,
  index: number,
  interval: IntervalInput,
  ctx: DomainContext,
): Execution {
  const current = execution.segments[index];
  if (!current) {
    throw new DomainError('segment.notFound', `No segment at index ${index}.`);
  }
  if (current.end === null) {
    throw new DomainError('segment.open', 'The running segment cannot be edited.');
  }
  const now = ctx.now();
  const next = validInterval(interval, now);
  const changed = next.start !== current.start || next.end !== current.end;
  const edited: Segment = { ...next, source: changed ? 'manual' : current.source };

  const segments = execution.segments
    .map((segment, i) => (i === index ? edited : segment))
    .sort((a, b) => toMs(a.start) - toMs(b.start));
  assertNoInternalOverlap(segments);

  return {
    ...execution,
    segments,
    completedAt:
      execution.status === 'completed' ? (segments.at(-1)?.end ?? execution.completedAt) : null,
    updatedAt: now,
  };
}

/** Recorded (non-estimated) seconds; an open running segment counts up to `nowMs`. */
export function recordedSeconds(execution: Execution, nowMs: number): number {
  const ms = intervalsOf(execution, nowMs).reduce((sum, [start, end]) => sum + (end - start), 0);
  return Math.floor(ms / 1000);
}

/**
 * Other non-deleted executions whose recorded intervals overlap `candidate`.
 * Overlaps between executions are allowed but should be shown as a warning (D-023).
 */
export function findOverlappingExecutions(
  candidate: Execution,
  others: readonly Execution[],
  nowMs: number,
): Execution[] {
  const mine = intervalsOf(candidate, nowMs);
  return others.filter(
    (other) =>
      other.id !== candidate.id &&
      other.deletedAt === null &&
      intervalsOf(other, nowMs).some(([s1, e1]) => mine.some(([s2, e2]) => s1 < e2 && s2 < e1)),
  );
}

/** Recorded intervals of an execution as `[startMs, endMs)` pairs; open segments end at `nowMs`. */
export function intervalsOf(execution: Execution, nowMs: number): [number, number][] {
  return execution.segments
    .map((segment): [number, number] => [
      toMs(segment.start),
      segment.end === null ? nowMs : toMs(segment.end),
    ])
    .filter(([start, end]) => end > start);
}

function newExecution(task: Task, ctx: DomainContext, now: Instant): Execution {
  return {
    id: ctx.newId(),
    userId: ctx.userId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    taskId: task.id,
    status: 'completed',
    segments: [],
    completedAt: null,
    estimatedSeconds: null,
    parameterValues: {},
    note: null,
  };
}

function closeOpenSegment(segments: readonly Segment[], now: Instant): Segment[] {
  const last = segments.at(-1);
  if (!last || last.end !== null) {
    return [...segments];
  }
  const closed = segments.slice(0, -1);
  // A zero-length segment carries no time and would break the `end > start` invariant.
  return toMs(now) > toMs(last.start) ? [...closed, { ...last, end: now }] : closed;
}

function validInterval(interval: IntervalInput, now: Instant): { start: Instant; end: Instant } {
  const start = toInstant(interval.start);
  const end = toInstant(interval.end);
  if (toMs(end) <= toMs(start)) {
    throw new DomainError('segment.endBeforeStart', 'End must be after start.');
  }
  if (toMs(end) > toMs(now)) {
    throw new DomainError('segment.inFuture', 'End cannot be in the future.');
  }
  return { start, end };
}

function assertNoInternalOverlap(sortedSegments: readonly Segment[]): void {
  for (let i = 1; i < sortedSegments.length; i++) {
    const previousEnd = sortedSegments[i - 1]?.end;
    const start = sortedSegments[i]?.start;
    if (previousEnd && start && toMs(start) < toMs(previousEnd)) {
      throw new DomainError('segment.overlap', 'Segments of one execution cannot overlap.');
    }
  }
}

function assertActive(task: Task): void {
  if (task.archivedAt !== null || task.deletedAt !== null) {
    throw new DomainError('task.archived', 'Archived or deleted tasks cannot be executed.');
  }
}

function assertStatus(execution: Execution, expected: Execution['status']): void {
  if (execution.deletedAt !== null || execution.status !== expected) {
    throw invalidTransition(execution, expected === 'running' ? 'pause' : 'resume');
  }
}

function invalidTransition(execution: Execution, action: string): DomainError {
  return new DomainError(
    'execution.invalidTransition',
    `Cannot ${action} an execution that is ${execution.deletedAt ? 'deleted' : execution.status}.`,
  );
}

function softDelete(execution: Execution, ctx: DomainContext): Execution {
  const now = ctx.now();
  return { ...execution, deletedAt: now, updatedAt: now };
}
