import { Injectable, computed, inject } from '@angular/core';

import {
  DomainError,
  type Execution,
  type Task,
  type IntervalInput,
  checkOff,
  createManualExecution,
  deleteExecution,
  editSegment,
  findOverlappingExecutions,
  discardExecution,
  pauseExecution,
  recordedSeconds,
  resumeExecution,
  startExecution,
  stopExecution,
  switchExecution,
} from '@lifeops/domain';

import { DOMAIN_CONTEXT } from '../data/domain-context';
import { liveSignal } from '../data/live-signal';
import { EXECUTION_REPOSITORY, TASK_REPOSITORY } from '../data/tokens';

/**
 * Timer and check-off commands (V0-SCOPE F4, F5). Every command re-reads the open execution
 * from storage, so the single-open-execution rule (D-019) holds across tabs and restarts.
 */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly tasks = inject(TASK_REPOSITORY);
  private readonly executions = inject(EXECUTION_REPOSITORY);
  private readonly ctx = inject(DOMAIN_CONTEXT);

  private readonly openQuery = liveSignal(() => this.executions.getOpen());

  /** The running or paused execution; `null` when none, also while loading. */
  readonly open = computed(() => this.openQuery() ?? null);
  readonly loaded = computed(() => this.openQuery() !== undefined);

  /** Recorded seconds of the open execution at `nowMs`. */
  elapsedSeconds(nowMs: number): number {
    const open = this.open();
    return open ? recordedSeconds(open, nowMs) : 0;
  }

  async start(taskId: string): Promise<Execution> {
    const task = await this.requireTask(taskId);
    const execution = startExecution(task, await this.executions.getOpen(), this.ctx);
    await this.executions.save(execution);
    return execution;
  }

  /** Stops whatever is open and starts `taskId`; call after the user confirmed. */
  async switchTo(taskId: string): Promise<{ stopped: Execution | null; started: Execution }> {
    const task = await this.requireTask(taskId);
    const result = switchExecution(await this.executions.getOpen(), task, this.ctx);
    await this.executions.save(...(result.stopped ? [result.stopped] : []), result.started);
    return result;
  }

  pause(): Promise<Execution> {
    return this.changeOpen((open) => pauseExecution(open, this.ctx));
  }

  resume(): Promise<Execution> {
    return this.changeOpen((open) => resumeExecution(open, this.ctx));
  }

  stop(): Promise<Execution> {
    return this.changeOpen((open) => stopExecution(open, this.ctx));
  }

  discard(): Promise<Execution> {
    return this.changeOpen((open) => discardExecution(open, this.ctx));
  }

  async checkOff(taskId: string): Promise<Execution> {
    const execution = checkOff(await this.requireTask(taskId), this.ctx);
    await this.executions.save(execution);
    return execution;
  }

  /** Reverts a just-completed execution (the Undo of a check-off). */
  undo(executionId: string): Promise<void> {
    return this.remove(executionId);
  }

  /** Deletes a completed execution from history. */
  async remove(executionId: string): Promise<void> {
    const execution = await this.executions.get(executionId);
    if (execution) {
      await this.executions.save(deleteExecution(execution, this.ctx));
    }
  }

  /** Builds, without saving, a manual entry (F6). Throws domain validation errors. */
  async prepareManual(taskId: string, interval: IntervalInput): Promise<Execution> {
    return createManualExecution(await this.requireTask(taskId), interval, this.ctx);
  }

  /**
   * Builds, without saving, an execution with edited segments. `index` refers to the
   * segment order as loaded, which stays meaningful while edits re-sort the segments.
   */
  async prepareEdit(
    executionId: string,
    changes: readonly (IntervalInput & { index: number })[],
  ): Promise<Execution> {
    const original = await this.executions.get(executionId);
    if (!original) {
      throw new Error(`Execution ${executionId} not found`);
    }
    let draft = original;
    for (const change of changes) {
      const before = original.segments[change.index];
      const index = draft.segments.findIndex(
        (s) => s.start === before?.start && s.end === before?.end,
      );
      draft = editSegment(draft, index, change, this.ctx);
    }
    return draft;
  }

  /** Other executions whose time overlaps `candidate`; a warning, not an error (D-023). */
  async overlapsWith(candidate: Execution): Promise<Execution[]> {
    return findOverlappingExecutions(candidate, await this.executions.list(), Date.now());
  }

  async save(execution: Execution): Promise<void> {
    await this.executions.save(execution);
  }

  private async changeOpen(apply: (open: Execution) => Execution): Promise<Execution> {
    const open = await this.executions.getOpen();
    if (!open) {
      throw new DomainError('execution.invalidTransition', 'Nothing is running.');
    }
    const next = apply(open);
    await this.executions.save(next);
    return next;
  }

  private async requireTask(taskId: string): Promise<Task> {
    const task = await this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }
    return task;
  }
}
