import { toMs } from './instant';
import { addDays, localDateOf, localDayBounds } from './time-zone';
import type { DurationSource, Execution, LocalDate, TimeSource } from './types';

type Interval = [start: number, end: number];

export interface DaySummary {
  date: LocalDate;
  /** Seconds per source. Recorded sources never overlap each other; see `summarizeDay`. */
  seconds: Record<DurationSource, number>;
  /** Timer + manual + reconstructed. */
  recordedSeconds: number;
  /** Recorded plus estimated. */
  totalSeconds: number;
}

export interface DayGroup {
  date: LocalDate;
  /** Newest first. */
  executions: Execution[];
}

/** More precise sources win where recorded intervals overlap (DOMAIN-MODEL → Time accounting). */
const SOURCE_PRIORITY: readonly TimeSource[] = ['timer', 'manual', 'reconstructed'];

/**
 * Time accounted to one local day.
 *
 * - Segments are clipped to the day, so a segment crossing midnight counts toward both days.
 * - Overlapping intervals are counted once; the overlap goes to the more precise source.
 * - Estimates of check-offs count toward the local day of completion.
 * - Open running segments count up to `nowMs`. Deleted executions are ignored.
 */
export function summarizeDay(
  executions: readonly Execution[],
  date: LocalDate,
  timeZone: string,
  nowMs: number,
): DaySummary {
  const { startMs, endMs } = localDayBounds(date, timeZone);
  const active = executions.filter((e) => e.deletedAt === null);

  const recordedMs: Record<TimeSource, number> = { timer: 0, manual: 0, reconstructed: 0 };
  let covered: Interval[] = [];
  for (const source of SOURCE_PRIORITY) {
    const intervals = merge(
      active.flatMap((execution) =>
        execution.segments
          .filter((segment) => segment.source === source)
          .map(
            (segment): Interval => [
              Math.max(toMs(segment.start), startMs),
              Math.min(segment.end === null ? nowMs : toMs(segment.end), endMs),
            ],
          ),
      ),
    );
    recordedMs[source] = intervals.reduce(
      (sum, interval) => sum + uncoveredMs(interval, covered),
      0,
    );
    covered = merge([...covered, ...intervals]);
  }

  const estimatedSeconds = active
    .filter(
      (e) =>
        e.segments.length === 0 &&
        e.estimatedSeconds !== null &&
        e.completedAt !== null &&
        localDateOf(e.completedAt, timeZone) === date,
    )
    .reduce((sum, e) => sum + (e.estimatedSeconds ?? 0), 0);

  const seconds: Record<DurationSource, number> = {
    timer: toSeconds(recordedMs.timer),
    manual: toSeconds(recordedMs.manual),
    reconstructed: toSeconds(recordedMs.reconstructed),
    estimated: estimatedSeconds,
  };
  const recordedSeconds = seconds.timer + seconds.manual + seconds.reconstructed;
  return { date, seconds, recordedSeconds, totalSeconds: recordedSeconds + estimatedSeconds };
}

/**
 * Groups executions for the history feed by the local day they belong to: the start of the
 * first segment, or the completion time of a check-off. Days and entries are newest first.
 */
export function groupExecutionsByDay(
  executions: readonly Execution[],
  timeZone: string,
): DayGroup[] {
  const groups = new Map<LocalDate, { anchor: number; execution: Execution }[]>();
  for (const execution of executions) {
    if (execution.deletedAt !== null) continue;
    const anchor = toMs(
      execution.segments[0]?.start ?? execution.completedAt ?? execution.createdAt,
    );
    const date = localDateOf(anchor, timeZone);
    const group = groups.get(date) ?? [];
    group.push({ anchor, execution });
    groups.set(date, group);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({
      date,
      executions: items.sort((a, b) => b.anchor - a.anchor).map((item) => item.execution),
    }));
}

/** Sorted, non-overlapping union of intervals; empty intervals are dropped. */
function merge(intervals: Interval[]): Interval[] {
  const sorted = intervals.filter(([s, e]) => e > s).sort((a, b) => a[0] - b[0]);
  const result: Interval[] = [];
  for (const [start, end] of sorted) {
    const last = result.at(-1);
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      result.push([start, end]);
    }
  }
  return result;
}

/** Length of `interval` not covered by the sorted, merged `covered` intervals. */
function uncoveredMs([start, end]: Interval, covered: readonly Interval[]): number {
  let free = end - start;
  for (const [cStart, cEnd] of covered) {
    const overlap = Math.min(end, cEnd) - Math.max(start, cStart);
    if (overlap > 0) free -= overlap;
  }
  return free;
}

function toSeconds(ms: number): number {
  return Math.floor(ms / 1000);
}

/** Distinct sources of an execution's time, most precise first; `estimated` for a check-off. */
export function sourcesOf(execution: Execution): DurationSource[] {
  if (execution.segments.length === 0) {
    return execution.estimatedSeconds !== null ? ['estimated'] : [];
  }
  return SOURCE_PRIORITY.filter((source) => execution.segments.some((s) => s.source === source));
}

/**
 * Local days touched by recorded (non-estimated) time, sorted ascending. A segment crossing
 * midnight touches both days, so the history can show a total for a day that has no entry
 * of its own. Open segments count up to `nowMs`.
 */
export function datesWithRecordedTime(
  executions: readonly Execution[],
  timeZone: string,
  nowMs: number,
): LocalDate[] {
  const dates = new Set<LocalDate>();
  for (const execution of executions) {
    if (execution.deletedAt !== null) continue;
    for (const segment of execution.segments) {
      const endMs = segment.end === null ? nowMs : toMs(segment.end);
      let date = localDateOf(segment.start, timeZone);
      while (localDayBounds(date, timeZone).startMs < endMs) {
        dates.add(date);
        date = addDays(date, 1);
      }
    }
  }
  return [...dates].sort();
}
