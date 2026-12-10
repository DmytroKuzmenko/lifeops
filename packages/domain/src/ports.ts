import type { Snapshot } from './snapshot';
import type { Execution, Settings, Task } from './types';

/*
 * Persistence ports (D-016). The domain depends only on these interfaces; v0 implements them
 * with IndexedDB in the browser, v1 adds a sync-capable implementation.
 *
 * `list*` methods return live (non-deleted) records. Soft-deleted records are only visible
 * through `SnapshotStore`, which export and sync use.
 */

export interface TaskRepository {
  list(): Promise<Task[]>;
  get(id: string): Promise<Task | undefined>;
  save(task: Task): Promise<void>;
}

export interface ExecutionRepository {
  list(): Promise<Execution[]>;
  get(id: string): Promise<Execution | undefined>;
  listByTask(taskId: string): Promise<Execution[]>;
  /** The single running or paused execution, if any (D-019). */
  getOpen(): Promise<Execution | null>;
  /** Whether the task has any live executions; decides between delete and archive. */
  hasExecutions(taskId: string): Promise<boolean>;
  /** Saves several executions atomically, e.g. stop one and start another. */
  save(...executions: Execution[]): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<Settings | null>;
  save(settings: Settings): Promise<void>;
}

export interface SnapshotStore {
  /** Everything, including soft-deleted records. */
  read(): Promise<Snapshot>;
  /** Replaces all data atomically. */
  replace(snapshot: Snapshot): Promise<void>;
}
