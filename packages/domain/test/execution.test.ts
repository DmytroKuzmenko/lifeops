import { describe, expect, it } from 'vitest';

import { DomainError } from '../src/errors';
import {
  checkOff,
  createManualExecution,
  deleteExecution,
  discardExecution,
  editSegment,
  findOverlappingExecutions,
  pauseExecution,
  recordedSeconds,
  resumeExecution,
  startExecution,
  stopExecution,
  switchExecution,
} from '../src/execution';
import { checkedOff, makeTask, testContext, timed } from './helpers';

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof DomainError) return error.code;
    throw error;
  }
  return undefined;
}

const task = makeTask({ id: 'task-1', defaultDurationSeconds: 900 });

describe('timer lifecycle', () => {
  it('start creates a running execution with one open timer segment', () => {
    const ctx = testContext();
    const execution = startExecution(task, null, ctx);

    expect(execution).toMatchObject({
      id: 'id-1',
      taskId: 'task-1',
      status: 'running',
      segments: [{ start: '2026-12-10T08:00:00.000Z', end: null, source: 'timer' }],
      completedAt: null,
      estimatedSeconds: null,
      deletedAt: null,
    });
  });

  it('refuses to start while another execution is open (D-019)', () => {
    const ctx = testContext();
    const open = startExecution(task, null, ctx);
    expect(codeOf(() => startExecution(task, open, ctx))).toBe('execution.alreadyOpen');
  });

  it('refuses to start an archived or deleted task', () => {
    const ctx = testContext();
    const archived = makeTask({ archivedAt: '2026-12-01T00:00:00.000Z' });
    const deleted = makeTask({ deletedAt: '2026-12-01T00:00:00.000Z' });
    expect(codeOf(() => startExecution(archived, null, ctx))).toBe('task.archived');
    expect(codeOf(() => checkOff(deleted, ctx))).toBe('task.archived');
  });

  it('pause closes the segment, resume opens a new one, stop completes', () => {
    const ctx = testContext();
    let execution = startExecution(task, null, ctx);
    ctx.advance(600);
    execution = pauseExecution(execution, ctx);
    expect(execution.status).toBe('paused');
    expect(execution.segments).toEqual([
      { start: '2026-12-10T08:00:00.000Z', end: '2026-12-10T08:10:00.000Z', source: 'timer' },
    ]);

    ctx.advance(300);
    execution = resumeExecution(execution, ctx);
    expect(execution.status).toBe('running');
    expect(execution.segments.at(-1)).toEqual({
      start: '2026-12-10T08:15:00.000Z',
      end: null,
      source: 'timer',
    });

    ctx.advance(120);
    execution = stopExecution(execution, ctx);
    expect(execution).toMatchObject({
      status: 'completed',
      completedAt: '2026-12-10T08:17:00.000Z',
      updatedAt: '2026-12-10T08:17:00.000Z',
    });
    expect(execution.segments).toHaveLength(2);
    expect(recordedSeconds(execution, Date.parse(ctx.now()))).toBe(600 + 120);
  });

  it('stopping a paused execution completes it at the end of its last segment', () => {
    const ctx = testContext();
    let execution = startExecution(task, null, ctx);
    ctx.advance(600);
    execution = pauseExecution(execution, ctx);
    ctx.advance(3600);
    execution = stopExecution(execution, ctx);

    expect(execution.completedAt).toBe('2026-12-10T08:10:00.000Z');
    expect(execution.updatedAt).toBe('2026-12-10T09:10:00.000Z');
  });

  it('drops a zero-length segment instead of storing end == start', () => {
    const ctx = testContext();
    const stopped = stopExecution(startExecution(task, null, ctx), ctx);
    expect(stopped.segments).toEqual([]);
    expect(stopped.completedAt).toBe('2026-12-10T08:00:00.000Z');
  });

  it('rejects invalid transitions', () => {
    const ctx = testContext();
    const running = startExecution(task, null, ctx);
    ctx.advance(60);
    const paused = pauseExecution(running, ctx);
    const completed = stopExecution(paused, ctx);

    expect(codeOf(() => pauseExecution(paused, ctx))).toBe('execution.invalidTransition');
    expect(codeOf(() => resumeExecution(running, ctx))).toBe('execution.invalidTransition');
    expect(codeOf(() => stopExecution(completed, ctx))).toBe('execution.invalidTransition');
    expect(codeOf(() => discardExecution(completed, ctx))).toBe('execution.invalidTransition');
    expect(codeOf(() => deleteExecution(running, ctx))).toBe('execution.invalidTransition');
  });

  it('discard soft-deletes an open execution', () => {
    const ctx = testContext();
    const running = startExecution(task, null, ctx);
    ctx.advance(5);
    expect(discardExecution(running, ctx).deletedAt).toBe('2026-12-10T08:00:05.000Z');
  });

  it('switch stops the open execution and starts the next task', () => {
    const ctx = testContext();
    const open = startExecution(task, null, ctx);
    ctx.advance(300);

    const { stopped, started } = switchExecution(open, makeTask({ id: 'task-2' }), ctx);

    expect(stopped?.status).toBe('completed');
    expect(stopped?.completedAt).toBe('2026-12-10T08:05:00.000Z');
    expect(started).toMatchObject({ taskId: 'task-2', status: 'running' });
    expect(started.segments[0]?.start).toBe('2026-12-10T08:05:00.000Z');
  });

  it('switch with nothing open just starts', () => {
    const { stopped, started } = switchExecution(null, task, testContext());
    expect(stopped).toBeNull();
    expect(started.status).toBe('running');
  });
});

describe('recordedSeconds', () => {
  it('counts an open running segment up to now', () => {
    const ctx = testContext();
    const running = startExecution(task, null, ctx);
    expect(recordedSeconds(running, Date.parse('2026-12-10T08:00:42.900Z'))).toBe(42);
  });

  it('is zero for a check-off', () => {
    expect(recordedSeconds(checkOff(task, testContext()), Date.now())).toBe(0);
  });
});

describe('checkOff', () => {
  it('completes without segments and snapshots the default duration', () => {
    const execution = checkOff(task, testContext());
    expect(execution).toMatchObject({
      status: 'completed',
      segments: [],
      completedAt: '2026-12-10T08:00:00.000Z',
      estimatedSeconds: 900,
    });
  });

  it('stores no estimate when the task has no default duration', () => {
    const execution = checkOff(makeTask({ defaultDurationSeconds: null }), testContext());
    expect(execution.estimatedSeconds).toBeNull();
  });
});

describe('createManualExecution', () => {
  it('creates a completed execution with one manual segment', () => {
    const ctx = testContext('2026-12-10T12:00:00.000Z');
    const execution = createManualExecution(
      task,
      { start: '2026-12-10T09:00:00.000Z', end: '2026-12-10T09:45:00.000Z' },
      ctx,
    );
    expect(execution).toMatchObject({
      status: 'completed',
      completedAt: '2026-12-10T09:45:00.000Z',
      segments: [
        { start: '2026-12-10T09:00:00.000Z', end: '2026-12-10T09:45:00.000Z', source: 'manual' },
      ],
    });
  });

  it('normalizes instants to UTC milliseconds', () => {
    const ctx = testContext('2026-12-10T12:00:00.000Z');
    const execution = createManualExecution(
      task,
      { start: '2026-12-10T10:00:00+01:00', end: '2026-12-10T10:30:00+01:00' },
      ctx,
    );
    expect(execution.segments[0]).toMatchObject({
      start: '2026-12-10T09:00:00.000Z',
      end: '2026-12-10T09:30:00.000Z',
    });
  });

  it('validates the interval', () => {
    const ctx = testContext('2026-12-10T12:00:00.000Z');
    const at = (start: string, end: string) => () =>
      createManualExecution(task, { start, end }, ctx);
    expect(codeOf(at('2026-12-10T10:00:00Z', '2026-12-10T10:00:00Z'))).toBe(
      'segment.endBeforeStart',
    );
    expect(codeOf(at('2026-12-10T11:00:00Z', '2026-12-10T13:00:00Z'))).toBe('segment.inFuture');
  });
});

describe('editSegment', () => {
  const ctx = () => testContext('2026-12-10T20:00:00.000Z');
  const execution = timed(
    'e1',
    'task-1',
    ['2026-12-10T08:00:00.000Z', '2026-12-10T09:00:00.000Z'],
    ['2026-12-10T10:00:00.000Z', '2026-12-10T11:00:00.000Z'],
  );

  it('changes the times and marks the segment as manual (D-023)', () => {
    const edited = editSegment(
      execution,
      1,
      { start: '2026-12-10T10:00:00.000Z', end: '2026-12-10T11:30:00.000Z' },
      ctx(),
    );
    expect(edited.segments[1]).toEqual({
      start: '2026-12-10T10:00:00.000Z',
      end: '2026-12-10T11:30:00.000Z',
      source: 'manual',
    });
    expect(edited.segments[0]?.source).toBe('timer');
    expect(edited.completedAt).toBe('2026-12-10T11:30:00.000Z');
    expect(edited.updatedAt).toBe('2026-12-10T20:00:00.000Z');
  });

  it('keeps the source when nothing actually changed', () => {
    const edited = editSegment(
      execution,
      0,
      { start: '2026-12-10T08:00:00.000Z', end: '2026-12-10T09:00:00.000Z' },
      ctx(),
    );
    expect(edited.segments[0]?.source).toBe('timer');
  });

  it('keeps segments ordered by start', () => {
    const edited = editSegment(
      execution,
      1,
      { start: '2026-12-10T06:00:00.000Z', end: '2026-12-10T07:00:00.000Z' },
      ctx(),
    );
    expect(edited.segments.map((s) => s.start)).toEqual([
      '2026-12-10T06:00:00.000Z',
      '2026-12-10T08:00:00.000Z',
    ]);
    expect(edited.completedAt).toBe('2026-12-10T09:00:00.000Z');
  });

  it('rejects invalid edits', () => {
    const c = ctx();
    const edit = (index: number, start: string, end: string) => () =>
      editSegment(execution, index, { start, end }, c);

    expect(codeOf(edit(5, '2026-12-10T08:00:00Z', '2026-12-10T08:30:00Z'))).toBe(
      'segment.notFound',
    );
    expect(codeOf(edit(0, '2026-12-10T09:00:00Z', '2026-12-10T08:00:00Z'))).toBe(
      'segment.endBeforeStart',
    );
    expect(codeOf(edit(0, '2026-12-10T19:00:00Z', '2026-12-10T21:00:00Z'))).toBe(
      'segment.inFuture',
    );
    expect(codeOf(edit(0, '2026-12-10T08:00:00Z', '2026-12-10T10:30:00Z'))).toBe('segment.overlap');
  });

  it('cannot edit the open segment of a running execution', () => {
    const c = testContext();
    const running = startExecution(task, null, c);
    c.advance(60);
    expect(
      codeOf(() =>
        editSegment(running, 0, { start: '2026-12-10T07:00:00Z', end: '2026-12-10T07:30:00Z' }, c),
      ),
    ).toBe('segment.open');
  });
});

describe('deleteExecution', () => {
  it('soft-deletes a completed execution', () => {
    const ctx = testContext();
    const done = checkOff(task, ctx);
    ctx.advance(1);
    expect(deleteExecution(done, ctx).deletedAt).toBe('2026-12-10T08:00:01.000Z');
  });
});

describe('findOverlappingExecutions', () => {
  it('finds other executions whose intervals overlap (warning only, D-023)', () => {
    const candidate = timed('new', 't', ['2026-12-10T09:30:00Z', '2026-12-10T10:30:00Z']);
    const others = [
      timed('a', 't', ['2026-12-10T09:00:00Z', '2026-12-10T09:45:00Z']),
      timed('b', 't', ['2026-12-10T10:30:00Z', '2026-12-10T11:00:00Z']),
      { ...timed('c', 't', ['2026-12-10T10:00:00Z', '2026-12-10T10:10:00Z']), deletedAt: 'x' },
      checkedOff('d', 't', '2026-12-10T10:00:00Z', 600),
      candidate,
    ];
    expect(
      findOverlappingExecutions(candidate, others, Date.parse('2026-12-10T12:00:00Z')),
    ).toEqual([others[0]]);
  });

  it('treats an open running segment as lasting until now', () => {
    const ctx = testContext('2026-12-10T10:00:00.000Z');
    const running = startExecution(task, null, ctx);
    const manual = timed('m', 't', ['2026-12-10T10:05:00Z', '2026-12-10T10:10:00Z', 'manual']);
    expect(
      findOverlappingExecutions(manual, [running], Date.parse('2026-12-10T10:20:00Z')),
    ).toEqual([running]);
  });
});
