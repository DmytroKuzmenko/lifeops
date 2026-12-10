import { Injectable, computed, inject } from '@angular/core';

import {
  DomainError,
  type Execution,
  type Task,
  checkOff,
  deleteExecution,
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
  async undo(executionId: string): Promise<void> {
    const execution = await this.executions.get(executionId);
    if (execution) {
      await this.executions.save(deleteExecution(execution, this.ctx));
    }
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
