import { describe, expect, it } from 'vitest';

import { DomainError } from '../src/errors';
import {
  EXPORT_FORMAT,
  EXPORT_VERSION,
  createExport,
  emptySnapshot,
  mergeSnapshots,
  parseExport,
} from '../src/snapshot';
import type { Settings } from '../src/types';
import { checkedOff, makeTask, timed } from './helpers';

const settings: Settings = {
  locale: 'de',
  timeZone: 'Europe/Berlin',
  defaultHorizonDays: 3,
  onboardingCompleted: true,
};

const base = {
  userId: 'local',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  deletedAt: null,
};

function snapshot() {
  return {
    ...emptySnapshot(),
    areas: [{ ...base, id: 'a1', name: 'Health', archivedAt: null }],
    projects: [
      {
        ...base,
        id: 'p1',
        name: 'German',
        areaId: 'a1',
        timeGoals: [{ period: 'week' as const, minimumSeconds: 18_000 }],
        archivedAt: null,
      },
    ],
    tasks: [
      makeTask({ id: 't1' }),
      makeTask({ id: 't2', title: 'Vacuum', deletedAt: '2026-12-05T00:00:00.000Z' }),
    ],
    executions: [
      timed('e1', 't1', ['2026-12-10T08:00:00.000Z', '2026-12-10T09:00:00.000Z']),
      checkedOff('e2', 't2', '2026-12-04T10:00:00.000Z', 600),
    ],
    settings,
  };
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof DomainError) return error.code;
    throw error;
  }
  return undefined;
}

describe('createExport / parseExport', () => {
  it('round-trips through JSON, including soft-deleted records', () => {
    const file = createExport(snapshot(), '2026-12-10T12:00:00.000Z');
    expect(file).toMatchObject({
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: '2026-12-10T12:00:00.000Z',
    });

    const parsed = parseExport(JSON.parse(JSON.stringify(file)));
    expect(parsed).toEqual(snapshot());
  });

  it('rejects something that is not a LifeOps export', () => {
    expect(codeOf(() => parseExport(null))).toBe('import.invalidFile');
    expect(codeOf(() => parseExport({ format: 'other', version: 1, data: {} }))).toBe(
      'import.invalidFile',
    );
    expect(codeOf(() => parseExport({ format: EXPORT_FORMAT, version: 1 }))).toBe(
      'import.invalidFile',
    );
  });

  it.each([0, '1', 1.5])('rejects version %s', (version) => {
    const file = { ...createExport(snapshot(), '2026-12-10T12:00:00.000Z'), version };
    expect(codeOf(() => parseExport(file))).toBe('import.invalidFile');
  });

  it('rejects files from a newer app version', () => {
    const file = { ...createExport(snapshot(), '2026-12-10T12:00:00.000Z'), version: 2 };
    expect(codeOf(() => parseExport(file))).toBe('import.unsupportedVersion');
  });

  it('names the first invalid record', () => {
    const file = createExport(snapshot(), '2026-12-10T12:00:00.000Z') as unknown as {
      data: { tasks: Record<string, unknown>[]; executions: Record<string, unknown>[] };
    };
    file.data.tasks[1] = { ...file.data.tasks[1], title: 42 };

    let error: unknown;
    try {
      parseExport(file);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe('import.invalidRecord');
    expect((error as DomainError).message).toContain('tasks[1].title');
  });

  it.each([
    [
      'an unknown segment source',
      (d: Data) =>
        (d.executions[0]!['segments'] = [
          { start: '2026-12-10T08:00:00.000Z', end: null, source: 'guess' },
        ]),
    ],
    ['an invalid instant', (d: Data) => (d.executions[0]!['completedAt'] = 'yesterday')],
    ['an unknown status', (d: Data) => (d.executions[0]!['status'] = 'done')],
    ['a duplicate id', (d: Data) => d.tasks.push({ ...d.tasks[0]! })],
    ['bad settings', (d: Data) => (d.settings = { ...settings, locale: 'fr' })],
    ['a missing table', (d: Data) => delete (d as Partial<Data>).areas],
    ['a record that is not an object', (d: Data) => (d.tasks[0] = 'task' as never)],
    ['an area without a name', (d: Data) => (d.areas[0]!['name'] = ' ')],
    [
      'a bad time goal',
      (d: Data) => (d.projects[0]!['timeGoals'] = [{ period: 'year', minimumSeconds: 60 }]),
    ],
    ['settings that are not an object', (d: Data) => (d.settings = 'de')],
  ])('rejects %s', (_, corrupt) => {
    const file = JSON.parse(JSON.stringify(createExport(snapshot(), '2026-12-10T12:00:00.000Z')));
    corrupt(file.data);
    expect(codeOf(() => parseExport(file))).toMatch(/^import\./);
  });
});

interface Data {
  areas: Record<string, unknown>[];
  projects: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  executions: Record<string, unknown>[];
  settings: unknown;
}

describe('mergeSnapshots', () => {
  it('keeps the newer version of each record by updatedAt and adds new records', () => {
    const current = {
      ...emptySnapshot(),
      tasks: [
        makeTask({ id: 'same', title: 'Local newer', updatedAt: '2026-12-10T10:00:00.000Z' }),
        makeTask({ id: 'older', title: 'Local older', updatedAt: '2026-12-01T00:00:00.000Z' }),
        makeTask({ id: 'local-only', title: 'Local only' }),
      ],
      settings,
    };
    const incoming = {
      ...emptySnapshot(),
      tasks: [
        makeTask({ id: 'same', title: 'Imported older', updatedAt: '2026-12-09T00:00:00.000Z' }),
        makeTask({ id: 'older', title: 'Imported newer', updatedAt: '2026-12-02T00:00:00.000Z' }),
        makeTask({ id: 'import-only', title: 'Import only' }),
      ],
      settings: { ...settings, locale: 'en' as const },
    };

    const merged = mergeSnapshots(current, incoming);

    expect(Object.fromEntries(merged.tasks.map((t) => [t.id, t.title]))).toEqual({
      same: 'Local newer',
      older: 'Imported newer',
      'local-only': 'Local only',
      'import-only': 'Import only',
    });
    // Settings belong to the device; merging keeps the current ones.
    expect(merged.settings).toEqual(settings);
  });

  it('a soft delete with a newer updatedAt wins over an older live record', () => {
    const current = { ...emptySnapshot(), tasks: [makeTask({ id: 'x' })] };
    const incoming = {
      ...emptySnapshot(),
      tasks: [
        makeTask({
          id: 'x',
          deletedAt: '2026-12-09T00:00:00.000Z',
          updatedAt: '2026-12-09T00:00:00.000Z',
        }),
      ],
    };
    expect(mergeSnapshots(current, incoming).tasks[0]?.deletedAt).toBe('2026-12-09T00:00:00.000Z');
  });

  it('takes imported settings when the device has none', () => {
    const merged = mergeSnapshots(emptySnapshot(), { ...emptySnapshot(), settings });
    expect(merged.settings).toEqual(settings);
  });
});
