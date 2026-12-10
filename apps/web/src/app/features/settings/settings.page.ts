import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  IonContent,
  IonHeader,
  IonItem,
  IonList,
  IonListHeader,
  IonRadio,
  IonRadioGroup,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { TranslocoDirective } from '@jsverse/transloco';

import { SUPPORTED_LANGUAGES, isSupportedLanguage } from '../../core/i18n/language';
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
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  protected readonly languages = inject(LanguageService);
  protected readonly supportedLanguages = SUPPORTED_LANGUAGES;

  protected onLanguageChange(value: unknown): void {
    if (isSupportedLanguage(value)) {
      this.languages.use(value);
    }
  }
}
