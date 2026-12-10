import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { homeOutline, settingsOutline, timeOutline } from 'ionicons/icons';

/** Bottom-tab application shell. The active-timer bar will live here (V0-SCOPE F5). */
@Component({
  selector: 'app-shell-page',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, TranslocoDirective],
  template: `
    <ion-tabs *transloco="let t">
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="home" data-testid="tab-home">
          <ion-icon name="home-outline" aria-hidden="true" />
          <ion-label>{{ t('tabs.home') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="history" data-testid="tab-history">
          <ion-icon name="time-outline" aria-hidden="true" />
          <ion-label>{{ t('tabs.history') }}</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="settings" data-testid="tab-settings">
          <ion-icon name="settings-outline" aria-hidden="true" />
          <ion-label>{{ t('tabs.settings') }}</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellPage {
  constructor() {
    addIcons({ homeOutline, timeOutline, settingsOutline });
  }
}
