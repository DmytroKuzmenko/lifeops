import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonNote } from '@ionic/angular/ion-note';
import { IonRadio } from '@ionic/angular/ion-radio';
import { IonRadioGroup } from '@ionic/angular/ion-radio-group';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslocoDirective } from '@jsverse/transloco';

import { SUPPORTED_LANGUAGES, isSupportedLanguage } from '../../core/i18n/language';
import { StoragePersistenceService } from '../../core/data/storage-persistence.service';
import { LanguageService } from '../../core/i18n/language.service';

@Component({
  selector: 'app-settings-page',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonRadioGroup,
    IonRadio,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('tabs.settings') }}</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content>
        <ion-list>
          <ion-list-header>{{ t('settings.language') }}</ion-list-header>
          <ion-radio-group
            [value]="languages.language()"
            (ionChange)="onLanguageChange($event.detail.value)"
          >
            @for (language of supportedLanguages; track language) {
              <ion-item>
                <ion-radio [value]="language" [attr.data-testid]="'language-' + language">
                  {{ t('language.' + language) }}
                </ion-radio>
              </ion-item>
            }
          </ion-radio-group>
        </ion-list>
        <ion-list>
          <ion-list-header>{{ t('settings.data') }}</ion-list-header>
          <ion-item>
            <ion-label>{{ t('settings.storage') }}</ion-label>
            <ion-note slot="end" data-testid="storage-state">
              {{ t('settings.storageState.' + storage.state()) }}
            </ion-note>
          </ion-item>
        </ion-list>
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  protected readonly languages = inject(LanguageService);
  protected readonly storage = inject(StoragePersistenceService);
  protected readonly supportedLanguages = SUPPORTED_LANGUAGES;

  protected onLanguageChange(value: unknown): void {
    if (isSupportedLanguage(value)) {
      void this.languages.use(value);
    }
  }
}
