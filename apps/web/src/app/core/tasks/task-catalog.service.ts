import { Injectable, type Signal, computed, inject } from '@angular/core';

import {
  type NewTaskInput,
  type Task,
  type TaskPatch,
  archiveTask,
  createTask,
  deleteTask,
  restoreTask,
  searchTasks,
  updateTask,
} from '@lifeops/domain';

import { DOMAIN_CONTEXT } from '../data/domain-context';
import { liveSignal } from '../data/live-signal';
import { EXECUTION_REPOSITORY, TASK_REPOSITORY } from '../data/tokens';

const byTitle = (a: Task, b: Task) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

/** The task catalog (V0-SCOPE F1): reactive lists plus the commands that change them. */
@Injectable({ providedIn: 'root' })
export class TaskCatalogService {
  private readonly tasks = inject(TASK_REPOSITORY);
  private readonly executions = inject(EXECUTION_REPOSITORY);
  private readonly ctx = inject(DOMAIN_CONTEXT);

  /** All live tasks, including archived ones; `undefined` while loading. */
  private readonly all = liveSignal(() => this.tasks.list());

  readonly loaded = computed(() => this.all() !== undefined);
  readonly active = computed(() =>
    (this.all() ?? []).filter((t) => t.archivedAt === null).sort(byTitle),
  );
  readonly archived = computed(() =>
    (this.all() ?? []).filter((t) => t.archivedAt !== null).sort(byTitle),
  );

  byId(id: string): Signal<Task | undefined> {
    return computed(() => this.find(id));
  }

  /** Reads the task with `id` (tracked when called inside a computed or template). */
  find(id: string): Task | undefined {
    return this.all()?.find((task) => task.id === id);
  }

  /** Active tasks matching `query` (domain search from 2 characters), or all active tasks. */
  filter(query: string): Task[] {
    const active = this.active();
    const results = searchTasks(query, active, new Map(), Date.now());
    return query.trim().length < 2 ? active : results.map((result) => result.task);
  }

  async create(input: NewTaskInput): Promise<Task> {
    const task = createTask(input, this.ctx);
    await this.tasks.save(task);
    return task;
  }

  async update(id: string, patch: TaskPatch): Promise<Task> {
    return this.change(id, (task) => updateTask(task, patch, this.ctx));
  }

  async archive(id: string): Promise<Task> {
    return this.change(id, (task) => archiveTask(task, this.ctx));
  }

  async restore(id: string): Promise<Task> {
    return this.change(id, (task) => restoreTask(task, this.ctx));
  }

  async canDelete(id: string): Promise<boolean> {
    return !(await this.executions.hasExecutions(id));
  }

  async remove(id: string): Promise<void> {
    const hasExecutions = await this.executions.hasExecutions(id);
    await this.change(id, (task) => deleteTask(task, { hasExecutions }, this.ctx));
  }

  private async change(id: string, apply: (task: Task) => Task): Promise<Task> {
    const task = await this.tasks.get(id);
    if (!task) {
      throw new Error(`Task ${id} not found`);
    }
    const next = apply(task);
    await this.tasks.save(next);
    return next;
  }
}
