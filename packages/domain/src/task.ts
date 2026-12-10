import { DomainError } from './errors';
import type { DomainContext, Task, TaskMode } from './types';

export interface NewTaskInput {
  title: string;
  aliases?: string[];
  defaultMode?: TaskMode;
  defaultDurationSeconds?: number | null;
  isFavorite?: boolean;
  projectId?: string | null;
  areaId?: string | null;
}

export type TaskPatch = Partial<
  Pick<
    Task,
    | 'title'
    | 'aliases'
    | 'defaultMode'
    | 'defaultDurationSeconds'
    | 'isFavorite'
    | 'projectId'
    | 'areaId'
  >
>;

export function createTask(input: NewTaskInput, ctx: DomainContext): Task {
  const now = ctx.now();
  return normalize({
    id: ctx.newId(),
    userId: ctx.userId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    title: input.title,
    aliases: input.aliases ?? [],
    defaultMode: input.defaultMode ?? 'timer',
    defaultDurationSeconds: input.defaultDurationSeconds ?? null,
    isFavorite: input.isFavorite ?? false,
    projectId: input.projectId ?? null,
    areaId: input.areaId ?? null,
    recurrence: null,
    parameters: [],
    archivedAt: null,
  });
}

export function updateTask(task: Task, patch: TaskPatch, ctx: DomainContext): Task {
  return normalize({ ...task, ...patch, updatedAt: ctx.now() });
}

export function archiveTask(task: Task, ctx: DomainContext): Task {
  const now = ctx.now();
  return { ...task, archivedAt: now, updatedAt: now };
}

export function restoreTask(task: Task, ctx: DomainContext): Task {
  return { ...task, archivedAt: null, updatedAt: ctx.now() };
}

/** Soft-deletes a task. A task with history can only be archived. */
export function deleteTask(
  task: Task,
  history: { hasExecutions: boolean },
  ctx: DomainContext,
): Task {
  if (history.hasExecutions) {
    throw new DomainError('task.hasHistory', 'A task with history can only be archived.');
  }
  const now = ctx.now();
  return { ...task, deletedAt: now, updatedAt: now };
}

function normalize(task: Task): Task {
  const title = collapseWhitespace(task.title);
  if (!title) {
    throw new DomainError('task.titleRequired', 'Task title is required.');
  }
  if (task.projectId !== null && task.areaId !== null) {
    throw new DomainError(
      'task.projectAndArea',
      'A task belongs to a project or an area, not both.',
    );
  }
  const duration = task.defaultDurationSeconds;
  if (duration !== null && !(Number.isInteger(duration) && duration > 0)) {
    throw new DomainError(
      'task.invalidDuration',
      'Default duration must be a positive whole number of seconds.',
    );
  }
  return { ...task, title, aliases: normalizeAliases(task.aliases, title) };
}

function normalizeAliases(aliases: readonly string[], title: string): string[] {
  const seen = new Set([title.toLocaleLowerCase()]);
  const result: string[] = [];
  for (const raw of aliases) {
    const alias = collapseWhitespace(raw);
    const key = alias.toLocaleLowerCase();
    if (alias && !seen.has(key)) {
      seen.add(key);
      result.push(alias);
    }
  }
  return result;
}

function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}
