import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonText } from '@ionic/angular/ion-text';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslocoDirective } from '@jsverse/transloco';

import { TaskCatalogService } from '../../core/tasks/task-catalog.service';
import { FeedbackService } from '../../core/ui/feedback.service';

@Component({
  selector: 'app-archived-tasks-page',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonText,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-buttons slot="start">
            <ion-back-button defaultHref="/tasks" [text]="t('common.back')" />
          </ion-buttons>
          <ion-title>{{ t('tasks.archivedTitle') }}</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content>
        @if (catalog.archived().length) {
          <ion-list>
            @for (task of catalog.archived(); track task.id) {
              <ion-item data-testid="archived-item">
                <ion-label>{{ task.title }}</ion-label>
                <ion-button
                  slot="end"
                  fill="clear"
                  (click)="restore(task.id)"
                  data-testid="restore-task"
                >
                  {{ t('tasks.restore') }}
                </ion-button>
              </ion-item>
            }
          </ion-list>
        } @else if (catalog.loaded()) {
          <ion-text color="medium">
            <p class="ion-padding">{{ t('tasks.archivedEmpty') }}</p>
          </ion-text>
        }
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArchivedTasksPage {
  protected readonly catalog = inject(TaskCatalogService);
  private readonly feedback = inject(FeedbackService);

  protected async restore(id: string): Promise<void> {
    try {
      await this.catalog.restore(id);
      await this.feedback.info('tasks.restored');
    } catch (error) {
      await this.feedback.error(error);
    }
  }
}
