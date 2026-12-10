import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular/ion-icon';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { checkmarkDone, play } from 'ionicons/icons';

import type { Task } from '@lifeops/domain';

import { ActivityService } from '../../core/executions/activity.service';
import { LaunchService } from '../../core/executions/launch.service';
import { PressDirective } from '../../shared/press.directive';

/** One-tap launch tile: tap runs the default mode, long press offers alternatives (D-024). */
@Component({
  selector: 'app-task-tile',
  imports: [IonIcon, TranslocoDirective, PressDirective],
  template: `
    <button
      *transloco="let t"
      type="button"
      class="tile"
      [class.active]="state() !== null"
      appPress
      (appTap)="launch.launch(task())"
      (appLongPress)="launch.chooseAction(task())"
      [attr.aria-label]="
        t(task().defaultMode === 'timer' ? 'timer.start' : 'timer.checkOff', {
          title: task().title,
        })
      "
      data-testid="task-tile"
    >
      <ion-icon
        [name]="task().defaultMode === 'timer' ? 'play' : 'checkmark-done'"
        aria-hidden="true"
      />
      <span class="title">{{ task().title }}</span>
      @if (state(); as status) {
        <span class="badge" data-testid="tile-state">{{ t('home.' + status) }}</span>
      }
    </button>
  `,
  styles: `
    :host {
      display: block;
    }
    .tile {
      width: 100%;
      min-height: 88px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: 12px;
      border: 1px solid var(--ion-color-step-150, #ddd);
      border-radius: 14px;
      background: var(--ion-item-background, var(--ion-background-color, #fff));
      color: var(--ion-text-color, #000);
      font: inherit;
      text-align: left;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      touch-action: manipulation;
    }
    .tile:active {
      background: var(--ion-color-step-100, #eee);
    }
    .tile:focus-visible {
      outline: 2px solid var(--ion-color-primary);
      outline-offset: 2px;
    }
    .tile.active {
      border-color: var(--ion-color-primary);
      box-shadow: inset 0 0 0 1px var(--ion-color-primary);
    }
    ion-icon {
      font-size: 22px;
      color: var(--ion-color-primary);
    }
    .title {
      font-weight: 600;
      line-height: 1.25;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .badge {
      font-size: 0.75rem;
      color: var(--ion-color-primary);
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskTileComponent {
  readonly task = input.required<Task>();

  protected readonly launch = inject(LaunchService);
  private readonly activity = inject(ActivityService);

  /** `running` / `paused` when this task has the open execution. */
  protected readonly state = computed(() => {
    const open = this.activity.open();
    return open?.taskId === this.task().id ? open.status : null;
  });

  constructor() {
    addIcons({ checkmarkDone, play });
  }
}
