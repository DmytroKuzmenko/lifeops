import { describe, expect, it } from 'vitest';

import {
  datesWithRecordedTime,
  groupExecutionsByDay,
  sourcesOf,
  summarizeDay,
} from '../src/accounting';
import type { Execution } from '../src/types';
import { checkedOff, makeExecution, timed } from './helpers';

const TZ = 'Europe/Berlin';
const LATER = Date.parse('2026-12-20T00:00:00Z');

describe('summarizeDay', () => {
  it('sums recorded time by source and adds estimates (D-006, D-022)', () => {
    const executions = [
      timed('a', 't1', ['2026-12-10T08:00:00Z', '2026-12-10T09:00:00Z']),
      timed('b', 't2', ['2026-12-10T10:00:00Z', '2026-12-10T10:30:00Z', 'manual']),
      checkedOff('c', 't3', '2026-12-10T12:00:00Z', 900),
      checkedOff('d', 't4', '2026-12-10T12:05:00Z', null),
    ];

    expect(summarizeDay(executions, '2026-12-10', TZ, LATER)).toEqual({
      date: '2026-12-10',
      seconds: { timer: 3600, manual: 1800, reconstructed: 0, estimated: 900 },
      recordedSeconds: 5400,
      totalSeconds: 6300,
    });
  });

  it('splits a segment at local midnight', () => {
    // 23:30 → 00:30 Berlin time
    const executions = [timed('a', 't1', ['2026-12-10T22:30:00Z', '2026-12-10T23:30:00Z'])];

    expect(summarizeDay(executions, '2026-12-10', TZ, LATER).seconds.timer).toBe(1800);
    expect(summarizeDay(executions, '2026-12-11', TZ, LATER).seconds.timer).toBe(1800);
  });

  it('does not double-count overlaps; the more precise source wins', () => {
    const executions = [
      timed('timer', 't1', ['2026-12-10T09:00:00Z', '2026-12-10T10:00:00Z']),
      // overlaps the timer by 30 minutes, adds 30 minutes of its own
      timed('manual', 't2', ['2026-12-10T09:30:00Z', '2026-12-10T10:30:00Z', 'manual']),
      // fully inside the manual one
      timed('recon', 't3', ['2026-12-10T10:00:00Z', '2026-12-10T10:20:00Z', 'reconstructed']),
      // a second timer overlapping the first one
      timed('timer2', 't4', ['2026-12-10T09:50:00Z', '2026-12-10T10:05:00Z']),
    ];

    const summary = summarizeDay(executions, '2026-12-10', TZ, LATER);
    expect(summary.seconds).toEqual({ timer: 3900, manual: 1500, reconstructed: 0, estimated: 0 });
    expect(summary.recordedSeconds).toBe(5400);
  });

  it('counts a running execution up to now', () => {
    const running = makeExecution({
      status: 'running',
      segments: [{ start: '2026-12-10T08:00:00Z', end: null, source: 'timer' }],
    });
    const now = Date.parse('2026-12-10T08:20:00Z');
    expect(summarizeDay([running], '2026-12-10', TZ, now).seconds.timer).toBe(1200);
  });

  it('ignores deleted executions', () => {
    const deleted: Execution = {
      ...timed('a', 't1', ['2026-12-10T08:00:00Z', '2026-12-10T09:00:00Z']),
      deletedAt: '2026-12-10T10:00:00Z',
    };
    expect(summarizeDay([deleted], '2026-12-10', TZ, LATER).totalSeconds).toBe(0);
  });

  it('attributes an estimate to the local day of completion', () => {
    const late = checkedOff('a', 't1', '2026-12-10T23:30:00Z', 600); // 00:30 next day in Berlin
    expect(summarizeDay([late], '2026-12-10', TZ, LATER).seconds.estimated).toBe(0);
    expect(summarizeDay([late], '2026-12-11', TZ, LATER).seconds.estimated).toBe(600);
  });
});

describe('groupExecutionsByDay', () => {
  it('groups by local day of the first segment or completion, newest first', () => {
    const executions = [
      timed('morning', 't1', ['2026-12-10T07:00:00Z', '2026-12-10T08:00:00Z']),
      checkedOff('evening', 't2', '2026-12-10T18:00:00Z', 300),
      timed('previous', 't3', ['2026-12-09T22:30:00Z', '2026-12-10T00:30:00Z']), // starts 23:30 Berlin, Dec 9
      { ...checkedOff('deleted', 't4', '2026-12-10T12:00:00Z', 60), deletedAt: 'x' },
    ];

    const groups = groupExecutionsByDay(executions, TZ);

    expect(groups.map((g) => g.date)).toEqual(['2026-12-10', '2026-12-09']);
    expect(groups[0]?.executions.map((e) => e.id)).toEqual(['evening', 'morning']);
    expect(groups[1]?.executions.map((e) => e.id)).toEqual(['previous']);
  });
});

describe('sourcesOf', () => {
  it('lists the distinct sources of an execution in precision order', () => {
    const mixed = timed(
      'm',
      't',
      ['2026-12-10T08:00:00Z', '2026-12-10T08:30:00Z', 'manual'],
      ['2026-12-10T09:00:00Z', '2026-12-10T09:30:00Z'],
      ['2026-12-10T10:00:00Z', '2026-12-10T10:30:00Z', 'manual'],
    );
    expect(sourcesOf(mixed)).toEqual(['timer', 'manual']);
  });

  it('reports estimated for a check-off with an estimate, nothing without one', () => {
    expect(sourcesOf(checkedOff('c', 't', '2026-12-10T12:00:00Z', 600))).toEqual(['estimated']);
    expect(sourcesOf(checkedOff('c', 't', '2026-12-10T12:00:00Z', null))).toEqual([]);
  });
});

describe('datesWithRecordedTime', () => {
  it('lists every local day that a recorded interval touches, including running ones', () => {
    const executions = [
      // 23:30 Dec 9 → 00:30 Dec 10 Berlin
      timed('late', 't', ['2026-12-09T22:30:00Z', '2026-12-09T23:30:00Z']),
      makeExecution({
        id: 'running',
        status: 'running',
        segments: [{ start: '2026-12-12T08:00:00Z', end: null, source: 'timer' }],
      }),
      checkedOff('check', 't', '2026-12-15T10:00:00Z', 600),
      {
        ...timed('deleted', 't', ['2026-12-20T08:00:00Z', '2026-12-20T09:00:00Z']),
        deletedAt: 'x',
      },
    ];
    const now = Date.parse('2026-12-13T09:00:00Z');
    expect(datesWithRecordedTime(executions, TZ, now)).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-12',
      '2026-12-13',
    ]);
  });
});
