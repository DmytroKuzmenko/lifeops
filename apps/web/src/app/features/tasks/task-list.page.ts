import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFab } from '@ionic/angular/ion-fab';
import { IonFabButton } from '@ionic/angular/ion-fab-button';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonNote } from '@ionic/angular/ion-note';
import { IonSearchbar } from '@ionic/angular/ion-searchbar';
import { IonText } from '@ionic/angular/ion-text';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import {
  add,
  archiveOutline,
  checkmarkCircleOutline,
  checkmarkDone,
  play,
  star,
  timerOutline,
} from 'ionicons/icons';

import { ActivityService } from '../../core/executions/activity.service';
import { LaunchService } from '../../core/executions/launch.service';
import { TaskCatalogService } from '../../core/tasks/task-catalog.service';

@Component({
  selector: 'app-task-list-page',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonSearchbar,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonText,
    IonFab,
    IonFabButton,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('tasks.title') }}</ion-title>
          <ion-buttons slot="end">
            <ion-button
              routerLink="/tasks/archived"
              [attr.aria-label]="t('tasks.showArchived')"
              data-testid="show-archived"
            >
              <ion-icon aria-hidden="true" slot="icon-only" name="archive-outline" />
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
        <ion-toolbar>
          <ion-searchbar
            [placeholder]="t('tasks.search')"
            [debounce]="100"
            (ionInput)="query.set($event.detail.value ?? '')"
            data-testid="task-search"
          />
        </ion-toolbar>
      </ion-header>

      <ion-content>
        @if (catalog.loaded()) {
          @if (tasks().length) {
            <ion-list data-testid="task-list">
              @for (task of tasks(); track task.id) {
                <ion-item
                  [routerLink]="['/tasks', task.id]"
                  [detail]="false"
                  data-testid="task-item"
                >
                  <ion-icon
                    slot="start"
                    [name]="
                      task.defaultMode === 'timer' ? 'timer-outline' : 'checkmark-circle-outline'
                    "
                    [attr.aria-label]="t('tasks.mode.' + task.defaultMode)"
                  />
                  <ion-label>
                    <h2>{{ task.title }}</h2>
                    @if (task.aliases.length) {
                      <p>{{ task.aliases.join(', ') }}</p>
                    }
                  </ion-label>
                  @if (task.isFavorite) {
                    <ion-icon
                      slot="end"
                      name="star"
                      color="warning"
                      [attr.aria-label]="t('tasks.favorite')"
                    />
                  }
                  @if (task.defaultDurationSeconds) {
                    <ion-note slot="end">{{ task.defaultDurationSeconds / 60 }}′</ion-note>
                  }
                  <ion-button
                    slot="end"
                    fill="clear"
                    [color]="runningTaskId() === task.id ? 'success' : 'primary'"
                    (click)="$event.stopPropagation(); $event.preventDefault(); launch.launch(task)"
                    [attr.aria-label]="
                      t(task.defaultMode === 'timer' ? 'timer.start' : 'timer.checkOff', {
                        title: task.title,
                      })
                    "
                    data-testid="launch-task"
                  >
                    <ion-icon
                      aria-hidden="true"
                      slot="icon-only"
                      [name]="task.defaultMode === 'timer' ? 'play' : 'checkmark-done'"
                    />
                  </ion-button>
                </ion-item>
              }
            </ion-list>
            <!-- Keeps the last task clear of the floating add button. -->
            <div style="height: 88px"></div>
          } @else {
            <ion-text color="medium">
              <p class="ion-padding" data-testid="task-list-empty">
                {{ query().trim() ? t('tasks.noMatches') : t('tasks.empty') }}
              </p>
            </ion-text>
          }
        }

        <ion-fab slot="fixed" vertical="bottom" horizontal="end">
          <ion-fab-button
            routerLink="/tasks/new"
            [attr.aria-label]="t('tasks.add')"
            data-testid="add-task"
          >
            <ion-icon aria-hidden="true" name="add" />
          </ion-fab-button>
        </ion-fab>
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskListPage {
  protected readonly catalog = inject(TaskCatalogService);
  protected readonly launch = inject(LaunchService);
  private readonly activity = inject(ActivityService);
  protected readonly runningTaskId = computed(() => this.activity.open()?.taskId ?? null);
  protected readonly query = signal('');
  protected readonly tasks = computed(() => this.catalog.filter(this.query()));

  constructor() {
    addIcons({
      add,
      archiveOutline,
      checkmarkCircleOutline,
      checkmarkDone,
      play,
      star,
      timerOutline,
    });
  }
}
