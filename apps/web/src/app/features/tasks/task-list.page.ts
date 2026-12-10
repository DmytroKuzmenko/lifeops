import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, archiveOutline, checkmarkCircleOutline, star, timerOutline } from 'ionicons/icons';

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
              <ion-icon slot="icon-only" name="archive-outline" />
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
                  [detail]="true"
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
                </ion-item>
              }
            </ion-list>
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
            <ion-icon name="add" />
          </ion-fab-button>
        </ion-fab>
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskListPage {
  protected readonly catalog = inject(TaskCatalogService);
  protected readonly query = signal('');
  protected readonly tasks = computed(() => this.catalog.filter(this.query()));

  constructor() {
    addIcons({ add, archiveOutline, checkmarkCircleOutline, star, timerOutline });
  }
}
