import { toInstant, toMs } from './instant';
import type { Instant, LocalDate } from './types';

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, format);
  }
  return format;
}

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(ms: number, timeZone: string): WallClock {
  const parts: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(ms)) {
    if (part.type !== 'literal') {
      parts[part.type] = Number(part.value);
    }
  }
  return {
    year: parts['year'] ?? 0,
    month: parts['month'] ?? 1,
    day: parts['day'] ?? 1,
    hour: parts['hour'] ?? 0,
    minute: parts['minute'] ?? 0,
    second: parts['second'] ?? 0,
  };
}

/** Offset of `timeZone` from UTC at the given instant, in milliseconds (e.g. +3_600_000 for CET). */
function offsetMs(ms: number, timeZone: string): number {
  const w = wallClock(ms, timeZone);
  const wallAsUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return wallAsUtc - (ms - (ms % 1000));
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

function parseDate(date: LocalDate): [number, number, number] {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return [year, month, day];
}

/** Local calendar date of an instant in `timeZone`. */
export function localDateOf(value: Instant | number, timeZone: string): LocalDate {
  const ms = typeof value === 'number' ? value : toMs(value);
  const w = wallClock(ms, timeZone);
  return `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`;
}

/** Calendar arithmetic on local dates. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [year, month, day] = parseDate(date);
  const d = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * UTC milliseconds for a local wall-clock time given as `Date.UTC(...)` of its fields.
 * A repeated time (fall back) resolves to its first occurrence; a time inside a gap
 * (spring forward) resolves to the same distance past the gap, as clocks would show it.
 */
function fromWallClock(wall: number, timeZone: string): number {
  const before = offsetMs(wall - DAY_MS, timeZone);
  const after = offsetMs(wall + DAY_MS, timeZone);
  const valid = [...new Set([before, after])]
    .map((offset) => wall - offset)
    .filter((candidate) => wall - candidate === offsetMs(candidate, timeZone));
  return valid.length ? Math.min(...valid) : wall - before;
}

/** UTC instant of local midnight at the start of `date`. */
function startOfLocalDay(date: LocalDate, timeZone: string): number {
  const [year, month, day] = parseDate(date);
  return fromWallClock(Date.UTC(year, month - 1, day), timeZone);
}

/** The instant of a local date and `HH:mm` time in `timeZone`. */
export function zonedInstant(date: LocalDate, time: string, timeZone: string): Instant {
  const [year, month, day] = parseDate(date);
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return toInstant(fromWallClock(Date.UTC(year, month - 1, day, hours, minutes), timeZone));
}

/** Local wall-clock time of an instant as `HH:mm`. */
export function localTimeOf(value: Instant | number, timeZone: string): string {
  const w = wallClock(typeof value === 'number' ? value : toMs(value), timeZone);
  return `${pad(w.hour)}:${pad(w.minute)}`;
}

/**
 * The local day `date` in `timeZone` as a half-open UTC range `[startMs, endMs)`.
 * Days are 23 or 25 hours long on DST transitions.
 */
export function localDayBounds(
  date: LocalDate,
  timeZone: string,
): { startMs: number; endMs: number } {
  return {
    startMs: startOfLocalDay(date, timeZone),
    endMs: startOfLocalDay(addDays(date, 1), timeZone),
  };
}
