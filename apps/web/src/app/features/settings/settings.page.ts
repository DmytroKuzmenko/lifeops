import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonNote } from '@ionic/angular/ion-note';
import { IonRadio } from '@ionic/angular/ion-radio';
import { IonRadioGroup } from '@ionic/angular/ion-radio-group';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import {
  cloudDownloadOutline,
  cloudUploadOutline,
  sparklesOutline,
  trashOutline,
} from 'ionicons/icons';

import { BackupService, type ImportMode } from '../../core/data/backup.service';
import { StoragePersistenceService } from '../../core/data/storage-persistence.service';
import { DemoService } from '../../core/demo/demo.service';
import { SUPPORTED_LANGUAGES, isSupportedLanguage } from '../../core/i18n/language';
import { LanguageService } from '../../core/i18n/language.service';
import { FeedbackService } from '../../core/ui/feedback.service';

/** Language and data management (V0-SCOPE F8). */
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
    IonIcon,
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
          <ion-item button [disabled]="busy()" (click)="exportData()" data-testid="export-data">
            <ion-icon slot="start" name="cloud-download-outline" aria-hidden="true" />
            <ion-label>
              {{ t('settings.export') }}
              <p>{{ t('settings.exportHint') }}</p>
            </ion-label>
          </ion-item>
          <ion-item
            button
            [disabled]="busy()"
            (click)="fileInput.click()"
            data-testid="import-data"
          >
            <ion-icon slot="start" name="cloud-upload-outline" aria-hidden="true" />
            <ion-label>
              {{ t('settings.import') }}
              <p>{{ t('settings.importHint') }}</p>
            </ion-label>
          </ion-item>
          <input
            #fileInput
            type="file"
            accept="application/json,.json"
            hidden
            (change)="importFile($event)"
            data-testid="import-file"
          />
          @if (demo.hasDemo()) {
            <ion-item button [disabled]="busy()" (click)="removeDemo()" data-testid="demo-remove">
              <ion-icon slot="start" name="sparkles-outline" aria-hidden="true" />
              <ion-label>{{ t('settings.demoRemove') }}</ion-label>
            </ion-item>
          } @else {
            <ion-item button [disabled]="busy()" (click)="loadDemo()" data-testid="demo-load">
              <ion-icon slot="start" name="sparkles-outline" aria-hidden="true" />
              <ion-label>{{ t('settings.demoLoad') }}</ion-label>
            </ion-item>
          }
          <ion-item button [disabled]="busy()" (click)="erase()" data-testid="erase-data">
            <ion-icon slot="start" name="trash-outline" color="danger" aria-hidden="true" />
            <ion-label color="danger">
              {{ t('settings.erase') }}
              <p>{{ t('settings.eraseHint') }}</p>
            </ion-label>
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
  protected readonly demo = inject(DemoService);
  private readonly backup = inject(BackupService);
  private readonly feedback = inject(FeedbackService);
  private readonly alerts = inject(AlertController);
  private readonly transloco = inject(TranslocoService);

  protected readonly supportedLanguages = SUPPORTED_LANGUAGES;
  protected readonly busy = signal(false);

  constructor() {
    addIcons({ cloudDownloadOutline, cloudUploadOutline, sparklesOutline, trashOutline });
  }

  protected onLanguageChange(value: unknown): void {
    if (isSupportedLanguage(value)) {
      void this.languages.use(value);
    }
  }

  protected exportData(): Promise<void> {
    return this.run(async () => {
      if ((await this.backup.exportToDevice()) === 'downloaded') {
        await this.feedback.info('settings.exported');
      }
    });
  }

  protected async importFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    await this.run(async () => {
      const snapshot = await this.backup.parseFile(file);
      const mode = (await this.backup.isEmpty()) ? 'replace' : await this.askImportMode();
      if (!mode) return;
      await this.backup.importSnapshot(snapshot, mode);
      // A replaced settings record may carry another language.
      await this.languages.init();
      await this.feedback.info('settings.imported', {
        tasks: snapshot.tasks.filter((task) => !task.deletedAt).length,
        entries: snapshot.executions.filter((execution) => !execution.deletedAt).length,
      });
    });
  }

  protected loadDemo(): Promise<void> {
    return this.run(async () => {
      await this.demo.load(this.languages.language());
      await this.feedback.info('settings.demoLoaded');
    });
  }

  protected async removeDemo(): Promise<void> {
    const confirmed = await this.confirm(
      'settings.demoRemoveTitle',
      'settings.demoRemoveMessage',
      'settings.demoRemove',
    );
    if (!confirmed) return;
    await this.run(async () => {
      await this.demo.remove();
      await this.feedback.info('settings.demoRemoved');
    });
  }

  protected async erase(): Promise<void> {
    const confirmed = await this.confirm(
      'settings.eraseTitle',
      'settings.eraseMessage',
      'settings.eraseConfirm',
    );
    if (!confirmed) return;
    await this.run(async () => {
      await this.backup.eraseAll();
      await this.feedback.info('settings.erased');
    });
  }

  private async askImportMode(): Promise<ImportMode | null> {
    const alert = await this.alerts.create({
      header: this.t('settings.importTitle'),
      message: this.t('settings.importMessage'),
      buttons: [
        { text: this.t('common.cancel'), role: 'cancel' },
        { text: this.t('settings.merge'), role: 'merge' },
        { text: this.t('settings.replace'), role: 'replace' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'merge' || role === 'replace' ? role : null;
  }

  private async confirm(
    headerKey: string,
    messageKey: string,
    confirmKey: string,
  ): Promise<boolean> {
    const alert = await this.alerts.create({
      header: this.t(headerKey),
      message: this.t(messageKey),
      buttons: [
        { text: this.t('common.cancel'), role: 'cancel' },
        { text: this.t(confirmKey), role: 'confirm' },
      ],
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'confirm';
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      await this.feedback.error(error);
    } finally {
      this.busy.set(false);
    }
  }

  private t(key: string): string {
    return this.transloco.translate(key);
  }
}
