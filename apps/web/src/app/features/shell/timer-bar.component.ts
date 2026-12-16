import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonIcon } from '@ionic/angular/ion-icon';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { closeCircleOutline, pause, play, stop } from 'ionicons/icons';

import { ActivityService } from '../../core/executions/activity.service';
import { LaunchService } from '../../core/executions/launch.service';
import { formatClock } from '../../core/format/duration';
import { TaskCatalogService } from '../../core/tasks/task-catalog.service';
import { TIMER_BAR_ID } from '../../core/ui/layout';

/** Persistent bar for the open execution, shown above the tab bar on every screen (F5). */
@Component({
  selector: 'app-timer-bar',
  imports: [IonButton, IonIcon, TranslocoDirective],
  template: `
    @if (open(); as execution) {
      <div
        *transloco="let t"
        class="bar"
        [class.paused]="execution.status === 'paused'"
        role="status"
        [id]="barId"
        data-testid="timer-bar"
      >
        <div class="info">
          <span class="title" data-testid="timer-title">{{ title() }}</span>
          <span class="meta">
            <span class="clock" data-testid="timer-elapsed">{{ elapsed() }}</span>
            @if (execution.status === 'paused') {
              · <span data-testid="timer-paused">{{ t('timer.paused') }}</span>
            }
          </span>
        </div>
        <ion-button
          fill="clear"
          (click)="launch.discard()"
          [attr.aria-label]="t('timer.discard')"
          data-testid="timer-discard"
        >
          <ion-icon aria-hidden="true" slot="icon-only" name="close-circle-outline" />
        </ion-button>
        @if (execution.status === 'running') {
          <ion-button
            fill="clear"
            (click)="launch.pause()"
            [attr.aria-label]="t('timer.pause')"
            data-testid="timer-pause"
          >
            <ion-icon aria-hidden="true" slot="icon-only" name="pause" />
          </ion-button>
        } @else {
          <ion-button
            fill="clear"
            (click)="launch.resume()"
            [attr.aria-label]="t('timer.resume')"
            data-testid="timer-resume"
          >
            <ion-icon aria-hidden="true" slot="icon-only" name="play" />
          </ion-button>
        }
        <ion-button
          fill="solid"
          shape="round"
          (click)="launch.stop()"
          [attr.aria-label]="t('timer.stop')"
          data-testid="timer-stop"
        >
          <ion-icon aria-hidden="true" slot="icon-only" name="stop" />
        </ion-button>
      </div>
    }
  `,
  styles: `
    .bar {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 6px 8px 6px 16px;
      background: var(--ion-color-primary);
      color: var(--ion-color-primary-contrast);
    }
    .bar ion-button {
      --color: var(--ion-color-primary-contrast);
    }
    .bar.paused {
      background: var(--ion-color-medium-shade);
    }
    .bar ion-button[fill='solid'] {
      --background: var(--ion-color-primary-contrast);
      --color: var(--ion-color-primary);
    }
    .info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .title {
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      font-size: 0.85em;
      opacity: 0.9;
    }
    .clock {
      font-variant-numeric: tabular-nums;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimerBarComponent {
  protected readonly launch = inject(LaunchService);
  protected readonly barId = TIMER_BAR_ID;
  private readonly activity = inject(ActivityService);
  private readonly catalog = inject(TaskCatalogService);

  private readonly now = signal(Date.now());
  protected readonly open = this.activity.open;
  protected readonly title = computed(() => {
    const open = this.open();
    return open ? (this.catalog.find(open.taskId)?.title ?? '') : '';
  });
  protected readonly elapsed = computed(() =>
    formatClock(this.activity.elapsedSeconds(this.now())),
  );

  constructor() {
    addIcons({ closeCircleOutline, pause, play, stop });

    // Tick once a second, only while a timer is running.
    let interval: ReturnType<typeof setInterval> | undefined;
    effect(() => {
      const running = this.open()?.status === 'running';
      clearInterval(interval);
      interval = undefined;
      this.now.set(Date.now());
      if (running) {
        interval = setInterval(() => this.now.set(Date.now()), 1000);
      }
    });
    inject(DestroyRef).onDestroy(() => clearInterval(interval));
  }
}
