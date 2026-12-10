import { Injectable, computed, inject } from '@angular/core';

import {
  type DayGroup,
  type DaySummary,
  type LocalDate,
  datesWithRecordedTime,
  groupExecutionsByDay,
  summarizeDay,
} from '@lifeops/domain';

import { liveSignal } from '../data/live-signal';
import { EXECUTION_REPOSITORY, SETTINGS_REPOSITORY } from '../data/tokens';
import { deviceTimeZone } from '../settings/default-settings';

/** The history feed (V0-SCOPE F7): executions grouped by local day, with per-day totals. */
@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly executionRepository = inject(EXECUTION_REPOSITORY);
  private readonly settingsRepository = inject(SETTINGS_REPOSITORY);

  private readonly executions = liveSignal(() => this.executionRepository.list());
  private readonly settings = liveSignal(() => this.settingsRepository.get());

  readonly loaded = computed(() => this.executions() !== undefined);
  readonly timeZone = computed(() => this.settings()?.timeZone ?? deviceTimeZone());

  /**
   * Days with entries or recorded time, newest first. An entry is listed on its start day;
   * a day reached only by time crossing midnight appears with its total and no entries.
   */
  readonly days = computed((): DayGroup[] => {
    const executions = this.executions() ?? [];
    const zone = this.timeZone();
    const groups = groupExecutionsByDay(executions, zone);
    const listed = new Set(groups.map((group) => group.date));
    const extra = datesWithRecordedTime(executions, zone, Date.now())
      .filter((date) => !listed.has(date))
      .map((date): DayGroup => ({ date, executions: [] }));
    return [...groups, ...extra].sort((a, b) => b.date.localeCompare(a.date));
  });

  /** Totals of one local day by source; overlapping time is counted once. */
  summary(date: LocalDate): DaySummary {
    return summarizeDay(this.executions() ?? [], date, this.timeZone(), Date.now());
  }
}
