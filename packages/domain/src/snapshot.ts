import { DomainError } from './errors';
import type { Area, BaseRecord, Execution, Instant, Project, Settings, Task } from './types';

export const EXPORT_FORMAT = 'lifeops-export';
export const EXPORT_VERSION = 1;

/** All user data, including soft-deleted records. The unit of export, import and (later) sync. */
export interface Snapshot {
  areas: Area[];
  projects: Project[];
  tasks: Task[];
  executions: Execution[];
  settings: Settings | null;
}

export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  exportedAt: Instant;
  data: Snapshot;
}

export function emptySnapshot(): Snapshot {
  return { areas: [], projects: [], tasks: [], executions: [], settings: null };
}

export function createExport(snapshot: Snapshot, exportedAt: Instant): ExportFile {
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportedAt, data: snapshot };
}

/**
 * Validates a parsed export file and returns its data.
 * Throws `import.invalidFile`, `import.unsupportedVersion` or `import.invalidRecord` (with the path).
 */
export function parseExport(value: unknown): Snapshot {
  if (!isObject(value) || value['format'] !== EXPORT_FORMAT || !isObject(value['data'])) {
    throw new DomainError('import.invalidFile', 'This is not a LifeOps export file.');
  }
  const version = value['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new DomainError('import.invalidFile', 'The export file has no valid version.');
  }
  if (version > EXPORT_VERSION) {
    throw new DomainError(
      'import.unsupportedVersion',
      `Export version ${version} is newer than this app supports (${EXPORT_VERSION}).`,
    );
  }

  const data = value['data'];
  const settings = data['settings'] ?? null;
  if (settings !== null) checkSettings(settings, 'settings');
  return {
    areas: table(data, 'areas', checkArea),
    projects: table(data, 'projects', checkProject),
    tasks: table(data, 'tasks', checkTask),
    executions: table(data, 'executions', checkExecution),
    settings: settings as Settings | null,
  };
}

/**
 * Merges an imported snapshot into the current one: per record id, the version with the later
 * `updatedAt` wins (ties keep the current one). Settings belong to the device and are kept,
 * unless the device has none yet.
 */
export function mergeSnapshots(current: Snapshot, incoming: Snapshot): Snapshot {
  return {
    areas: mergeById(current.areas, incoming.areas),
    projects: mergeById(current.projects, incoming.projects),
    tasks: mergeById(current.tasks, incoming.tasks),
    executions: mergeById(current.executions, incoming.executions),
    settings: current.settings ?? incoming.settings,
  };
}

function mergeById<T extends BaseRecord>(current: readonly T[], incoming: readonly T[]): T[] {
  const byId = new Map(current.map((record) => [record.id, record]));
  for (const record of incoming) {
    const existing = byId.get(record.id);
    if (!existing || Date.parse(record.updatedAt) > Date.parse(existing.updatedAt)) {
      byId.set(record.id, record);
    }
  }
  return [...byId.values()];
}

// --- validation -------------------------------------------------------------------------------

type Obj = Record<string, unknown>;
type Check = (value: unknown, path: string) => void;

function table<T extends BaseRecord>(data: Obj, name: string, check: Check): T[] {
  const rows = data[name];
  if (!Array.isArray(rows)) {
    throw invalid(name, 'must be a list');
  }
  const ids = new Set<string>();
  rows.forEach((row, index) => {
    const path = `${name}[${index}]`;
    check(row, path);
    const id = (row as BaseRecord).id;
    if (ids.has(id)) throw invalid(`${path}.id`, `duplicates "${id}"`);
    ids.add(id);
  });
  return rows as T[];
}

function checkBase(value: unknown, path: string): Obj {
  if (!isObject(value)) throw invalid(path, 'must be an object');
  field(value, path, 'id', isNonEmptyString);
  field(value, path, 'userId', isNonEmptyString);
  field(value, path, 'createdAt', isInstant);
  field(value, path, 'updatedAt', isInstant);
  field(value, path, 'deletedAt', nullable(isInstant));
  return value;
}

function checkArea(value: unknown, path: string): void {
  const v = checkBase(value, path);
  field(v, path, 'name', isNonEmptyString);
  field(v, path, 'archivedAt', nullable(isInstant));
}

function checkProject(value: unknown, path: string): void {
  const v = checkBase(value, path);
  field(v, path, 'name', isNonEmptyString);
  field(v, path, 'areaId', nullable(isNonEmptyString));
  field(
    v,
    path,
    'timeGoals',
    isArrayOf(
      (g) =>
        isObject(g) &&
        oneOf('day', 'week', 'month')(g['period']) &&
        isPositiveInteger(g['minimumSeconds']),
    ),
  );
  field(v, path, 'archivedAt', nullable(isInstant));
}

function checkTask(value: unknown, path: string): void {
  const v = checkBase(value, path);
  field(v, path, 'title', isNonEmptyString);
  field(v, path, 'aliases', isArrayOf(isString));
  field(v, path, 'defaultMode', oneOf('check', 'timer'));
  field(v, path, 'defaultDurationSeconds', nullable(isPositiveInteger));
  field(v, path, 'isFavorite', isBoolean);
  field(v, path, 'projectId', nullable(isNonEmptyString));
  field(v, path, 'areaId', nullable(isNonEmptyString));
  field(v, path, 'recurrence', nullable(isObject));
  field(v, path, 'parameters', isArrayOf(isObject));
  field(v, path, 'archivedAt', nullable(isInstant));
}

function checkExecution(value: unknown, path: string): void {
  const v = checkBase(value, path);
  field(v, path, 'taskId', isNonEmptyString);
  field(v, path, 'status', oneOf('running', 'paused', 'completed'));
  field(
    v,
    path,
    'segments',
    isArrayOf(
      (s) =>
        isObject(s) &&
        isInstant(s['start']) &&
        nullable(isInstant)(s['end']) &&
        oneOf('timer', 'manual', 'reconstructed')(s['source']),
    ),
  );
  field(v, path, 'completedAt', nullable(isInstant));
  field(v, path, 'estimatedSeconds', nullable(isPositiveInteger));
  field(v, path, 'parameterValues', isObject);
  field(v, path, 'note', nullable(isString));
}

function checkSettings(value: unknown, path: string): void {
  if (!isObject(value)) throw invalid(path, 'must be an object');
  field(value, path, 'locale', oneOf('en', 'de'));
  field(value, path, 'timeZone', isNonEmptyString);
  field(value, path, 'defaultHorizonDays', isPositiveInteger);
  field(value, path, 'onboardingCompleted', isBoolean);
}

function field(value: Obj, path: string, key: string, check: (v: unknown) => boolean): void {
  if (!check(value[key])) throw invalid(`${path}.${key}`, 'has an invalid value');
}

function invalid(path: string, problem: string): DomainError {
  return new DomainError('import.invalidRecord', `${path} ${problem}.`);
}

function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isString(value: unknown): value is string {
  return typeof value === 'string';
}
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}
function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}
function isInstant(value: unknown): value is Instant {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}
function nullable(check: (v: unknown) => boolean) {
  return (value: unknown) => value === null || check(value);
}
function oneOf(...allowed: string[]) {
  return (value: unknown) => typeof value === 'string' && allowed.includes(value);
}
function isArrayOf(check: (v: unknown) => boolean) {
  return (value: unknown) => Array.isArray(value) && value.every(check);
}
