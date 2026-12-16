import { describe, expect, it } from 'vitest';

import {
  createExport,
  findOverlappingExecutions,
  localDateOf,
  parseExport,
  sourcesOf,
} from '@lifeops/domain';

import { DEMO_ID_PREFIX, generateDemoData, isDemoId } from './demo-data';

const NOW = Date.parse('2026-12-10T19:30:00.000Z'); // 20:30 in Berlin
const TZ = 'Europe/Berlin';

describe('generateDemoData', () => {
  const demo = generateDemoData({ nowMs: NOW, timeZone: TZ, locale: 'en', seed: 42 });

  it('creates about 15 tasks with favorites, both modes and aliases', () => {
    expect(demo.tasks.length).toBeGreaterThanOrEqual(14);
    expect(demo.tasks.length).toBeLessThanOrEqual(16);
    expect(demo.tasks.filter((t) => t.isFavorite).length).toBeGreaterThanOrEqual(4);
    expect(new Set(demo.tasks.map((t) => t.defaultMode))).toEqual(new Set(['timer', 'check']));
    expect(demo.tasks.some((t) => t.aliases.length > 0)).toBe(true);
  });

  it('covers the last two weeks including today, and nothing in the future', () => {
    const days = new Set(
      demo.executions.map((e) => localDateOf(e.completedAt ?? e.segments[0]!.start, TZ)),
    );
    expect(days.has('2026-12-10')).toBe(true);
    expect(days.has('2026-11-27')).toBe(true);
    expect(days.size).toBeGreaterThanOrEqual(13);
    for (const execution of demo.executions) {
      for (const segment of execution.segments) {
        expect(Date.parse(segment.end!)).toBeLessThanOrEqual(NOW);
      }
      expect(Date.parse(execution.completedAt!)).toBeLessThanOrEqual(NOW);
    }
  });

  it('uses every v0 time source and some multi-part timers', () => {
    const sources = new Set(demo.executions.flatMap(sourcesOf));
    expect(sources).toEqual(new Set(['timer', 'manual', 'estimated']));
    expect(demo.executions.some((e) => e.segments.length > 1)).toBe(true);
  });

  it('never overlaps recorded time between entries', () => {
    for (const execution of demo.executions) {
      expect(findOverlappingExecutions(execution, demo.executions, NOW)).toEqual([]);
    }
  });

  it('passes import validation and marks every record as demo', () => {
    const parsed = parseExport(
      JSON.parse(JSON.stringify(createExport(demo, '2026-12-10T19:30:00.000Z'))),
    );
    expect(parsed.tasks).toHaveLength(demo.tasks.length);
    expect([...demo.tasks, ...demo.executions].every((r) => isDemoId(r.id))).toBe(true);
    expect(demo.executions.every((e) => demo.tasks.some((t) => t.id === e.taskId))).toBe(true);
    expect(DEMO_ID_PREFIX).toBe('demo-');
  });

  it('is deterministic for a seed and localized titles', () => {
    const again = generateDemoData({ nowMs: NOW, timeZone: TZ, locale: 'en', seed: 42 });
    expect(again).toEqual(demo);
    const german = generateDemoData({ nowMs: NOW, timeZone: TZ, locale: 'de', seed: 42 });
    expect(german.tasks.map((t) => t.title)).toContain('Lesen');
  });
});
