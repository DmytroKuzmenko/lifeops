import Dexie, { type Table } from 'dexie';

import type { Area, Execution, Project, Settings, Task } from '@lifeops/domain';

/** Settings are a single row keyed by this id. */
export const SETTINGS_ID = 'settings';
export type StoredSettings = Settings & { id: typeof SETTINGS_ID };

/**
 * The on-device IndexedDB database (D-016).
 *
 * Schema changes get a new `version(n)` with an upgrade function; never edit an old version.
 */
export class LifeOpsDb extends Dexie {
  declare tasks: Table<Task, string>;
  declare executions: Table<Execution, string>;
  declare areas: Table<Area, string>;
  declare projects: Table<Project, string>;
  declare settings: Table<StoredSettings, string>;

  constructor(name = 'lifeops') {
    super(name);
    this.version(1).stores({
      tasks: 'id, updatedAt',
      executions: 'id, taskId, status, updatedAt',
      areas: 'id, updatedAt',
      projects: 'id, updatedAt',
      settings: 'id',
    });
  }
}
