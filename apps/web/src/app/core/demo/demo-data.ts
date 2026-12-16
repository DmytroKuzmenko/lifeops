import {
  type Execution,
  type Instant,
  type LocalDate,
  type Snapshot,
  type Task,
  type TaskMode,
  type TimeSource,
  addDays,
  emptySnapshot,
  localDateOf,
  toInstant,
  zonedInstant,
} from '@lifeops/domain';

/** Every demo record id starts with this, so demo data can be removed again (V0-SCOPE F8). */
export const DEMO_ID_PREFIX = 'demo-';

export const isDemoId = (id: string): boolean => id.startsWith(DEMO_ID_PREFIX);

export interface DemoOptions {
  nowMs: number;
  timeZone: string;
  locale: 'en' | 'de';
  /** Same seed, same data: tests and screenshots stay stable. */
  seed?: number;
  days?: number;
}

interface TaskSpec {
  key: string;
  title: { en: string; de: string };
  mode: TaskMode;
  minutes?: number;
  favorite?: boolean;
  aliases?: { en: string[]; de: string[] };
}

const TASKS: readonly TaskSpec[] = [
  {
    key: 'reading',
    title: { en: 'Reading', de: 'Lesen' },
    mode: 'timer',
    favorite: true,
    aliases: { en: ['books'], de: ['Bücher'] },
  },
  {
    key: 'teeth',
    title: { en: 'Brush teeth', de: 'Zähne putzen' },
    mode: 'check',
    minutes: 3,
    favorite: true,
  },
  {
    key: 'morning',
    title: { en: 'Morning routine', de: 'Morgenroutine' },
    mode: 'timer',
    favorite: true,
  },
  {
    key: 'german',
    title: { en: 'German lesson', de: 'Deutschstunde' },
    mode: 'timer',
    favorite: true,
    aliases: { en: ['Deutsch'], de: ['Deutsch'] },
  },
  {
    key: 'vitamins',
    title: { en: 'Take vitamins', de: 'Vitamine nehmen' },
    mode: 'check',
    minutes: 1,
    favorite: true,
  },
  {
    key: 'workout',
    title: { en: 'Workout', de: 'Training' },
    mode: 'timer',
    aliases: { en: ['gym'], de: ['Fitness'] },
  },
  {
    key: 'movie',
    title: { en: 'Watch a movie', de: 'Film schauen' },
    mode: 'timer',
    aliases: { en: ['film', 'cinema'], de: ['Kino'] },
  },
  { key: 'lunch', title: { en: 'Lunch', de: 'Mittagessen' }, mode: 'timer' },
  { key: 'dinner', title: { en: 'Dinner', de: 'Abendessen' }, mode: 'timer' },
  {
    key: 'jobs',
    title: { en: 'Job applications', de: 'Bewerbungen' },
    mode: 'timer',
    aliases: { en: ['job search'], de: ['Jobsuche'] },
  },
  { key: 'walk', title: { en: 'Walk', de: 'Spaziergang' }, mode: 'timer' },
  { key: 'meditation', title: { en: 'Meditation', de: 'Meditation' }, mode: 'timer', minutes: 10 },
  {
    key: 'linen',
    title: { en: 'Change bed linen', de: 'Bettwäsche wechseln' },
    mode: 'check',
    minutes: 15,
    aliases: { en: ['sheets'], de: ['Bettzeug'] },
  },
  {
    key: 'bathroom',
    title: { en: 'Clean bathroom', de: 'Bad putzen' },
    mode: 'check',
    minutes: 25,
  },
  { key: 'vacuum', title: { en: 'Vacuum', de: 'Staubsaugen' }, mode: 'check', minutes: 20 },
];

/** Small, fast, seedable PRNG (mulberry32). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const MINUTE = 60_000;

/**
 * About two weeks of plausible, non-overlapping history ending now, in the user's time zone
 * and language. Slots are laid out so recorded intervals never overlap; jitter keeps it human.
 */
export function generateDemoData(options: DemoOptions): Snapshot {
  const { nowMs, timeZone, locale, seed = 2026, days = 14 } = options;
  const rand = random(seed);
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const chance = (p: number) => rand() < p;

  const createdAt = toInstant(nowMs - (days + 1) * 86_400_000);
  const tasks: Task[] = TASKS.map((spec) => ({
    id: `${DEMO_ID_PREFIX}task-${spec.key}`,
    userId: 'local',
    createdAt,
    updatedAt: createdAt,
    deletedAt: null,
    title: spec.title[locale],
    aliases: spec.aliases?.[locale] ?? [],
    defaultMode: spec.mode,
    defaultDurationSeconds: spec.minutes ? spec.minutes * 60 : null,
    isFavorite: spec.favorite ?? false,
    projectId: null,
    areaId: null,
    recurrence: null,
    parameters: [],
    archivedAt: null,
  }));
  const taskId = (key: string) => `${DEMO_ID_PREFIX}task-${key}`;
  const minutesOf = (key: string) => TASKS.find((t) => t.key === key)?.minutes ?? null;

  const executions: Execution[] = [];
  let counter = 0;
  const base = (key: string, completedAt: Instant): Execution => ({
    id: `${DEMO_ID_PREFIX}exec-${String(++counter).padStart(4, '0')}`,
    userId: 'local',
    createdAt: completedAt,
    updatedAt: completedAt,
    deletedAt: null,
    taskId: taskId(key),
    status: 'completed',
    segments: [],
    completedAt,
    estimatedSeconds: null,
    parameterValues: {},
    note: null,
  });

  /** A timed entry made of `[startOffsetMin, lengthMin]` parts from a local `HH:mm`. */
  const timed = (key: string, date: LocalDate, at: string, parts: [number, number][]) => {
    const origin = Date.parse(zonedInstant(date, at, timeZone));
    const source: TimeSource = chance(0.25) ? 'manual' : 'timer';
    const segments = parts.map(([offset, length]) => ({
      start: toInstant(origin + offset * MINUTE),
      end: toInstant(origin + (offset + length) * MINUTE),
      source,
    }));
    const end = segments.at(-1)?.end;
    if (!end || Date.parse(end) > nowMs) return;
    executions.push({ ...base(key, end), segments });
  };

  const checkOff = (key: string, date: LocalDate, at: string) => {
    const when = Date.parse(zonedInstant(date, at, timeZone)) + between(0, 10) * MINUTE;
    if (when > nowMs) return;
    const minutes = minutesOf(key);
    executions.push({
      ...base(key, toInstant(when)),
      estimatedSeconds: minutes ? minutes * 60 : null,
    });
  };

  const today = localDateOf(nowMs, timeZone);
  for (let back = days - 1; back >= 0; back--) {
    const date = addDays(today, -back);
    const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
    const weekend = weekday === 0 || weekday === 6;

    // Morning: routine 07:00–07:35, teeth, meditation 07:40–07:55, vitamins.
    timed('morning', date, '07:00', [[between(0, 5), between(20, 30)]]);
    checkOff('teeth', date, '07:35');
    if (chance(0.5)) timed('meditation', date, '07:40', [[0, between(8, 12)]]);
    checkOff('vitamins', date, '07:56');

    // Weekday job search 10:00–11:45, with a pause: two parts.
    if (!weekend) {
      const first = between(30, 50);
      const pause = between(8, 15);
      timed('jobs', date, '10:00', [
        [0, first],
        [first + pause, between(20, 40)],
      ]);
    }

    timed('lunch', date, '12:30', [[between(0, 5), between(30, 40)]]);
    if (chance(0.4)) timed('walk', date, '16:30', [[between(0, 10), between(30, 40)]]);
    if (chance(0.7)) timed('german', date, '18:00', [[between(0, 5), between(40, 55)]]);
    timed('dinner', date, '19:15', [[between(0, 5), between(25, 35)]]);

    if (weekend) {
      timed('movie', date, '20:00', [[between(0, 10), between(90, 120)]]);
    } else {
      if (weekday % 2 === 1) timed('workout', date, '20:00', [[between(0, 5), between(40, 55)]]);
      timed('reading', date, '21:15', [[between(0, 5), between(20, 40)]]);
    }
    checkOff('teeth', date, '22:30');

    // Weekly chores on fixed days back, so each appears about twice.
    if (back === 12 || back === 5) checkOff('linen', date, '15:00');
    if (back === 10 || back === 3) checkOff('bathroom', date, '15:00');
    if (back === 8 || back === 1) checkOff('vacuum', date, '15:30');
  }

  return { ...emptySnapshot(), tasks, executions };
}
