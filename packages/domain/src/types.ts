/**
 * Core LifeOps entities. See docs/DOMAIN-MODEL.md for the rules behind every field.
 */

/** ISO-8601 instant in UTC with millisecond precision, e.g. `2026-12-10T08:00:00.000Z`. */
export type Instant = string;

/** Calendar date in the user's time zone, `YYYY-MM-DD`. */
export type LocalDate = string;

/** Where a recorded interval came from (D-006). */
export type TimeSource = 'timer' | 'manual' | 'reconstructed';

/** A time source plus estimated/default durations, which have no interval. */
export type DurationSource = TimeSource | 'estimated';

/** Fields every persisted record carries (D-016). */
export interface BaseRecord {
  id: string;
  userId: string;
  createdAt: Instant;
  updatedAt: Instant;
  /** Soft delete marker; deleted records are hidden but kept for sync. */
  deletedAt: Instant | null;
}

export interface Area extends BaseRecord {
  name: string;
  archivedAt: Instant | null;
}

export interface TimeGoal {
  period: 'day' | 'week' | 'month';
  minimumSeconds: number;
}

export interface Project extends BaseRecord {
  name: string;
  areaId: string | null;
  timeGoals: TimeGoal[];
  archivedAt: Instant | null;
}

export interface Recurrence {
  mode: 'fromCompletion';
  intervalDays: number;
  horizonDays: number | null;
}

export type ParameterValue = string | number | boolean;

export interface ParameterDefinition {
  key: string;
  label: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  defaultValue: ParameterValue | null;
  unit: string | null;
}

export type TaskMode = 'check' | 'timer';

export interface Task extends BaseRecord {
  title: string;
  aliases: string[];
  defaultMode: TaskMode;
  defaultDurationSeconds: number | null;
  isFavorite: boolean;
  projectId: string | null;
  areaId: string | null;
  recurrence: Recurrence | null;
  parameters: ParameterDefinition[];
  archivedAt: Instant | null;
}

export interface Segment {
  start: Instant;
  /** `null` only for the last segment of a running execution. */
  end: Instant | null;
  source: TimeSource;
}

export type ExecutionStatus = 'running' | 'paused' | 'completed';

export interface Execution extends BaseRecord {
  taskId: string;
  status: ExecutionStatus;
  segments: Segment[];
  completedAt: Instant | null;
  /** Snapshot of the task's default duration; only for a check-off without segments. */
  estimatedSeconds: number | null;
  parameterValues: Record<string, ParameterValue>;
  note: string | null;
}

export interface Settings {
  locale: 'en' | 'de';
  timeZone: string;
  defaultHorizonDays: number;
  onboardingCompleted: boolean;
}

/** Everything a domain operation needs from the outside world, injected for determinism. */
export interface DomainContext {
  /** Current instant. */
  now(): Instant;
  /** New unique, time-ordered id (UUIDv7 in the app). */
  newId(): string;
  /** Owner of new records; `"local"` in v0. */
  userId: string;
}
