import { describe, expect, it } from 'vitest';

import {
  computeUsage,
  normalizeText,
  recentTasks,
  searchTasks,
  textRelevance,
} from '../src/search';
import type { Task } from '../src/types';
import { checkedOff, makeExecution, makeTask, timed } from './helpers';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

describe('normalizeText', () => {
  it('lowercases, strips accents, folds ß and collapses whitespace', () => {
    expect(normalizeText('  Café   Straße  ')).toBe('cafe strasse');
    expect(normalizeText('Übungen')).toBe('ubungen');
  });
});

describe('textRelevance', () => {
  it('ranks exact > prefix > word prefix > substring > typo > no match', () => {
    const exact = textRelevance('reading', 'Reading');
    const prefix = textRelevance('read', 'Reading books');
    const wordPrefix = textRelevance('book', 'Reading books');
    const substring = textRelevance('adin', 'Reading');
    const typo = textRelevance('redaing', 'Reading');
    const none = textRelevance('xyz', 'Reading');

    expect(exact).toBe(1);
    expect(prefix).toBeGreaterThan(wordPrefix);
    expect(wordPrefix).toBeGreaterThan(substring);
    expect(substring).toBeGreaterThan(typo);
    expect(typo).toBeGreaterThan(0);
    expect(none).toBe(0);
  });

  it('tolerates a typo while the word is still being typed', () => {
    expect(textRelevance('raedi', 'Reading')).toBeGreaterThan(0);
  });

  it('is strict for very short tokens', () => {
    expect(textRelevance('rx', 'Reading')).toBe(0);
  });

  it('requires every query word to match', () => {
    expect(textRelevance('watch movie', 'Watch a movie')).toBeGreaterThan(0);
    expect(textRelevance('watch tv', 'Watch a movie')).toBe(0);
  });

  it('ignores accents and case', () => {
    expect(textRelevance('strasse', 'Straße putzen')).toBeGreaterThan(0.8);
  });
});

describe('computeUsage', () => {
  it('counts completed executions in the last 30 days and tracks the last use', () => {
    const executions = [
      checkedOff('a', 't1', daysAgo(1), null),
      timed('b', 't1', [daysAgo(3), daysAgo(2.9)]),
      checkedOff('old', 't1', daysAgo(40), null),
      { ...checkedOff('deleted', 't1', daysAgo(1), null), deletedAt: 'x' },
      makeExecution({
        id: 'running',
        taskId: 't2',
        status: 'running',
        segments: [{ start: daysAgo(0.1), end: null, source: 'timer' }],
      }),
    ];

    const usage = computeUsage(executions, NOW);

    expect(usage.get('t1')).toEqual({ count: 2, lastUsedMs: Date.parse(daysAgo(1)) });
    expect(usage.get('t2')).toEqual({ count: 0, lastUsedMs: Date.parse(daysAgo(0.1)) });
  });
});

describe('searchTasks', () => {
  const tasks: Task[] = [
    makeTask({ id: 'reading', title: 'Reading' }),
    makeTask({ id: 'reading-de', title: 'Reading German news' }),
    makeTask({ id: 'movie', title: 'Watch a movie', aliases: ['film'] }),
    makeTask({ id: 'archived', title: 'Reading old', archivedAt: daysAgo(5) }),
    makeTask({ id: 'deleted', title: 'Reading deleted', deletedAt: daysAgo(5) }),
  ];

  it('returns nothing below 2 characters', () => {
    expect(searchTasks('r', tasks, new Map(), NOW)).toEqual([]);
    expect(searchTasks('  ', tasks, new Map(), NOW)).toEqual([]);
  });

  it('finds tasks by alias', () => {
    expect(searchTasks('film', tasks, new Map(), NOW).map((r) => r.task.id)).toEqual(['movie']);
  });

  it('finds tasks despite a typo', () => {
    expect(searchTasks('redaing', tasks, new Map(), NOW)[0]?.task.id).toBe('reading');
  });

  it('excludes archived and deleted tasks', () => {
    const ids = searchTasks('reading', tasks, new Map(), NOW).map((r) => r.task.id);
    expect(ids).not.toContain('archived');
    expect(ids).not.toContain('deleted');
  });

  it('ranks frequently and recently used tasks higher among equal matches', () => {
    const twins = [
      makeTask({ id: 'a', title: 'Workout legs' }),
      makeTask({ id: 'b', title: 'Workout arms' }),
    ];
    const usage = computeUsage(
      [
        checkedOff('1', 'b', daysAgo(1), null),
        checkedOff('2', 'b', daysAgo(2), null),
        checkedOff('3', 'a', daysAgo(20), null),
      ],
      NOW,
    );

    expect(searchTasks('workout', twins, usage, NOW).map((r) => r.task.id)).toEqual(['b', 'a']);
  });

  it('breaks full ties alphabetically for a stable order', () => {
    const twins = [
      makeTask({ id: 'z', title: 'Stretch b' }),
      makeTask({ id: 'y', title: 'Stretch a' }),
    ];
    expect(searchTasks('stretch', twins, new Map(), NOW).map((r) => r.task.id)).toEqual(['y', 'z']);
  });
});

describe('recentTasks', () => {
  it('lists used, non-favorite, active tasks by frequency and recency', () => {
    const tasks = [
      makeTask({ id: 'often', title: 'Often' }),
      makeTask({ id: 'recent', title: 'Recent' }),
      makeTask({ id: 'fav', title: 'Favorite', isFavorite: true }),
      makeTask({ id: 'unused', title: 'Unused' }),
      makeTask({ id: 'archived', title: 'Archived', archivedAt: daysAgo(1) }),
    ];
    const usage = computeUsage(
      [
        ...[5, 6, 7, 8].map((d, i) => checkedOff(`o${i}`, 'often', daysAgo(d), null)),
        checkedOff('r', 'recent', daysAgo(0.5), null),
        checkedOff('f', 'fav', daysAgo(0.1), null),
        checkedOff('x', 'archived', daysAgo(0.1), null),
      ],
      NOW,
    );

    expect(recentTasks(tasks, usage, NOW).map((t) => t.id)).toEqual(['often', 'recent']);
    expect(recentTasks(tasks, usage, NOW, 1).map((t) => t.id)).toEqual(['often']);
  });
});
