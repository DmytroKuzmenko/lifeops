import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonText } from '@ionic/angular/ion-text';
import { NavController } from '@ionic/angular/nav-controller';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, sparklesOutline } from 'ionicons/icons';

import { DemoService } from '../../core/demo/demo.service';
import { LanguageService } from '../../core/i18n/language.service';
import { SettingsService } from '../../core/settings/settings.service';
import { FeedbackService } from '../../core/ui/feedback.service';

/** First run (V0-SCOPE F9): start empty or explore with demo data. */
@Component({
  selector: 'app-welcome-page',
  imports: [IonContent, IonButton, IonIcon, IonText, IonSpinner, TranslocoDirective],
  template: `
    <ion-content *transloco="let t" class="ion-padding">
      <div class="welcome">
        <h1>{{ t('welcome.title') }}</h1>
        <ion-text color="medium">
          <p>{{ t('welcome.text') }}</p>
        </ion-text>

        <div class="choice">
          <ion-button
            expand="block"
            (click)="start(false)"
            [disabled]="busy()"
            data-testid="welcome-empty"
          >
            <ion-icon aria-hidden="true" slot="start" name="add" />
            {{ t('welcome.empty') }}
          </ion-button>
          <ion-text color="medium"
            ><p>{{ t('welcome.emptyHint') }}</p></ion-text
          >
        </div>

        <div class="choice">
          <ion-button
            expand="block"
            fill="outline"
            (click)="start(true)"
            [disabled]="busy()"
            data-testid="welcome-demo"
          >
            @if (busy()) {
              <ion-spinner slot="start" name="crescent" />
            } @else {
              <ion-icon aria-hidden="true" slot="start" name="sparkles-outline" />
            }
            {{ t('welcome.demo') }}
          </ion-button>
          <ion-text color="medium"
            ><p>{{ t('welcome.demoHint') }}</p></ion-text
          >
        </div>
      </div>
    </ion-content>
  `,
  styles: `
    .welcome {
      max-width: 420px;
      margin: 12vh auto 0;
    }
    h1 {
      font-size: 1.8rem;
      font-weight: 700;
    }
    .choice {
      margin-top: 28px;
    }
    .choice p {
      margin: 6px 4px 0;
      font-size: 0.9rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomePage {
  private readonly settings = inject(SettingsService);
  private readonly demo = inject(DemoService);
  private readonly language = inject(LanguageService);
  private readonly feedback = inject(FeedbackService);
  private readonly nav = inject(NavController);

  protected readonly busy = signal(false);

  constructor() {
    addIcons({ add, sparklesOutline });
  }

  protected async start(withDemo: boolean): Promise<void> {
    this.busy.set(true);
    try {
      if (withDemo) {
        await this.demo.load(this.language.language());
      }
      await this.settings.update({
        onboardingCompleted: true,
        locale: this.language.language(),
      });
      await this.nav.navigateRoot('/home');
    } catch (error) {
      await this.feedback.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}
