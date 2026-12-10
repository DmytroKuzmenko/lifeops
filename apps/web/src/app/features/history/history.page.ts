import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonContent, IonHeader, IonText, IonTitle, IonToolbar } from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';

@Component({
  selector: 'app-history-page',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonText, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('tabs.history') }}</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content class="ion-padding">
        <ion-text color="medium">
          <p>{{ t('history.empty') }}</p>
        </ion-text>
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryPage {}
