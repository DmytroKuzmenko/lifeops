import { Injectable, computed, inject } from '@angular/core';

import { type Task, computeUsage, recentTasks, searchTasks } from '@lifeops/domain';

import { liveSignal } from '../data/live-signal';
import { EXECUTION_REPOSITORY } from '../data/tokens';
import { TaskCatalogService } from './task-catalog.service';

/** Maximum Recent / frequent tiles on the home screen (V0-SCOPE F2). */
export const RECENT_LIMIT = 8;

/**
 * What to offer for launching (D-024): favorites, recent/frequent tasks and ranked search,
 * all derived from the catalog and execution history.
 */
@Injectable({ providedIn: 'root' })
export class LaunchpadService {
  private readonly catalog = inject(TaskCatalogService);
  private readonly executionRepository = inject(EXECUTION_REPOSITORY);
  private readonly executions = liveSignal(() => this.executionRepository.list());

  readonly loaded = computed(() => this.catalog.loaded() && this.executions() !== undefined);
  readonly isCatalogEmpty = computed(
    () => this.catalog.active().length === 0 && this.catalog.archived().length === 0,
  );

  /** Usage per task; recomputed whenever history changes. */
  private readonly usage = computed(() => computeUsage(this.executions() ?? [], Date.now()));

  readonly favorites = computed(() => this.catalog.active().filter((task) => task.isFavorite));
  readonly recent = computed(() =>
    recentTasks(this.catalog.active(), this.usage(), Date.now(), RECENT_LIMIT),
  );

  /** Ranked results; empty below the minimum query length (F3). */
  search(query: string): Task[] {
    return searchTasks(query, this.catalog.active(), this.usage(), Date.now()).map((r) => r.task);
  }
}
