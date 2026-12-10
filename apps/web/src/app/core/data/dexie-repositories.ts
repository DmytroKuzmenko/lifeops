import type {
  Execution,
  ExecutionRepository,
  Settings,
  SettingsRepository,
  Snapshot,
  SnapshotStore,
  Task,
  TaskRepository,
} from '@lifeops/domain';

import { type LifeOpsDb, SETTINGS_ID, type StoredSettings } from './lifeops-db';

const isLive = (record: { deletedAt: string | null }) => record.deletedAt === null;

export class DexieTaskRepository implements TaskRepository {
  constructor(private readonly db: LifeOpsDb) {}

  list(): Promise<Task[]> {
    return this.db.tasks.filter(isLive).toArray();
  }

  async get(id: string): Promise<Task | undefined> {
    const task = await this.db.tasks.get(id);
    return task && isLive(task) ? task : undefined;
  }

  async save(task: Task): Promise<void> {
    await this.db.tasks.put(task);
  }
}

export class DexieExecutionRepository implements ExecutionRepository {
  constructor(private readonly db: LifeOpsDb) {}

  list(): Promise<Execution[]> {
    return this.db.executions.filter(isLive).toArray();
  }

  async get(id: string): Promise<Execution | undefined> {
    const execution = await this.db.executions.get(id);
    return execution && isLive(execution) ? execution : undefined;
  }

  listByTask(taskId: string): Promise<Execution[]> {
    return this.db.executions.where('taskId').equals(taskId).filter(isLive).toArray();
  }

  async getOpen(): Promise<Execution | null> {
    const open = await this.db.executions
      .where('status')
      .anyOf('running', 'paused')
      .filter(isLive)
      .first();
    return open ?? null;
  }

  async hasExecutions(taskId: string): Promise<boolean> {
    const first = await this.db.executions.where('taskId').equals(taskId).filter(isLive).first();
    return first !== undefined;
  }

  async save(...executions: Execution[]): Promise<void> {
    await this.db.transaction('rw', this.db.executions, () =>
      this.db.executions.bulkPut(executions),
    );
  }
}

export class DexieSettingsRepository implements SettingsRepository {
  constructor(private readonly db: LifeOpsDb) {}

  async get(): Promise<Settings | null> {
    const row = await this.db.settings.get(SETTINGS_ID);
    return row ? withoutId(row) : null;
  }

  async save(settings: Settings): Promise<void> {
    await this.db.settings.put({ ...settings, id: SETTINGS_ID });
  }
}

export class DexieSnapshotStore implements SnapshotStore {
  constructor(private readonly db: LifeOpsDb) {}

  read(): Promise<Snapshot> {
    const { db } = this;
    return db.transaction(
      'r',
      [db.areas, db.projects, db.tasks, db.executions, db.settings],
      async () => {
        const settings = await db.settings.get(SETTINGS_ID);
        return {
          areas: await db.areas.toArray(),
          projects: await db.projects.toArray(),
          tasks: await db.tasks.toArray(),
          executions: await db.executions.toArray(),
          settings: settings ? withoutId(settings) : null,
        };
      },
    );
  }

  async replace(snapshot: Snapshot): Promise<void> {
    const { db } = this;
    await db.transaction(
      'rw',
      [db.areas, db.projects, db.tasks, db.executions, db.settings],
      async () => {
        await Promise.all([
          db.areas.clear(),
          db.projects.clear(),
          db.tasks.clear(),
          db.executions.clear(),
          db.settings.clear(),
        ]);
        await db.areas.bulkPut(snapshot.areas);
        await db.projects.bulkPut(snapshot.projects);
        await db.tasks.bulkPut(snapshot.tasks);
        await db.executions.bulkPut(snapshot.executions);
        if (snapshot.settings) {
          await db.settings.put({ ...snapshot.settings, id: SETTINGS_ID });
        }
      },
    );
  }
}

function withoutId(row: StoredSettings): Settings {
  const { locale, timeZone, defaultHorizonDays, onboardingCompleted } = row;
  return { locale, timeZone, defaultHorizonDays, onboardingCompleted };
}
