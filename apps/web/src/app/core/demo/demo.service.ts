import { Injectable, computed, inject } from '@angular/core';

import { BackupService } from '../data/backup.service';
import { SNAPSHOT_STORE } from '../data/tokens';
import { HistoryService } from '../executions/history.service';
import type { Language } from '../i18n/language';
import { TaskCatalogService } from '../tasks/task-catalog.service';
import { generateDemoData, isDemoId } from './demo-data';

/** Loads and removes demo data (V0-SCOPE F8, F9). Demo records are recognized by their ids. */
@Injectable({ providedIn: 'root' })
export class DemoService {
  private readonly backup = inject(BackupService);
  private readonly store = inject(SNAPSHOT_STORE);
  private readonly catalog = inject(TaskCatalogService);
  private readonly history = inject(HistoryService);

  readonly hasDemo = computed(() =>
    [...this.catalog.active(), ...this.catalog.archived()].some((task) => isDemoId(task.id)),
  );

  /** Adds demo data, titled in `locale`, next to whatever exists. */
  async load(locale: Language): Promise<void> {
    const demo = generateDemoData({
      nowMs: Date.now(),
      timeZone: this.history.timeZone(),
      locale,
      seed: Date.now(),
    });
    await this.backup.importSnapshot(demo, 'merge');
  }

  /** Removes every demo record, including demo tasks the user edited; real data stays. */
  async remove(): Promise<void> {
    const snapshot = await this.store.read();
    await this.store.replace({
      ...snapshot,
      tasks: snapshot.tasks.filter((task) => !isDemoId(task.id)),
      executions: snapshot.executions.filter(
        (execution) => !isDemoId(execution.id) && !isDemoId(execution.taskId),
      ),
    });
  }
}
