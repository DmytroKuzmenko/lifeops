import { InjectionToken, inject } from '@angular/core';

import type {
  ExecutionRepository,
  SettingsRepository,
  SnapshotStore,
  TaskRepository,
} from '@lifeops/domain';

import {
  DexieExecutionRepository,
  DexieSettingsRepository,
  DexieSnapshotStore,
  DexieTaskRepository,
} from './dexie-repositories';
import { LifeOpsDb } from './lifeops-db';

/*
 * Persistence is wired through tokens bound to the domain ports, so features depend on the
 * interfaces and v1 can swap in a sync-capable implementation (D-016).
 */

export const LIFEOPS_DB = new InjectionToken<LifeOpsDb>('LifeOpsDb', {
  providedIn: 'root',
  factory: () => new LifeOpsDb(),
});

export const TASK_REPOSITORY = new InjectionToken<TaskRepository>('TaskRepository', {
  providedIn: 'root',
  factory: () => new DexieTaskRepository(inject(LIFEOPS_DB)),
});

export const EXECUTION_REPOSITORY = new InjectionToken<ExecutionRepository>('ExecutionRepository', {
  providedIn: 'root',
  factory: () => new DexieExecutionRepository(inject(LIFEOPS_DB)),
});

export const SETTINGS_REPOSITORY = new InjectionToken<SettingsRepository>('SettingsRepository', {
  providedIn: 'root',
  factory: () => new DexieSettingsRepository(inject(LIFEOPS_DB)),
});

export const SNAPSHOT_STORE = new InjectionToken<SnapshotStore>('SnapshotStore', {
  providedIn: 'root',
  factory: () => new DexieSnapshotStore(inject(LIFEOPS_DB)),
});
