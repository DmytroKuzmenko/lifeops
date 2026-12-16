import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonText } from '@ionic/angular/ion-text';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, search } from 'ionicons/icons';

import { LaunchpadService } from '../../core/tasks/launchpad.service';
import { TaskTileComponent } from './task-tile.component';

/** Home: favorites and recent/frequent tiles for one-tap launch (V0-SCOPE F2). */
@Component({
  selector: 'app-home-page',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButton,
    IonIcon,
    IonText,
    TranslocoDirective,
    TaskTileComponent,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('app.name') }}</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content class="ion-padding">
        @if (launchpad.loaded()) {
          @if (launchpad.isCatalogEmpty()) {
            <div class="empty" data-testid="home-empty">
              <h2>{{ t('home.emptyTitle') }}</h2>
              <ion-text color="medium">
                <p>{{ t('home.emptyText') }}</p>
              </ion-text>
              <ion-button routerLink="/tasks/new" data-testid="create-first-task">
                <ion-icon aria-hidden="true" slot="start" name="add" />
                {{ t('home.createFirst') }}
              </ion-button>
            </div>
          } @else {
            <button
              type="button"
              class="search"
              routerLink="/home/search"
              data-testid="open-search"
            >
              <ion-icon name="search" aria-hidden="true" />
              <span>{{ t('search.placeholder') }}</span>
            </button>

            @if (launchpad.favorites().length) {
              <h3>{{ t('home.favorites') }}</h3>
              <div class="grid" data-testid="favorite-tiles">
                @for (task of launchpad.favorites(); track task.id) {
                  <app-task-tile [task]="task" />
                }
              </div>
            }

            @if (launchpad.recent().length) {
              <h3>{{ t('home.recent') }}</h3>
              <div class="grid" data-testid="recent-tiles">
                @for (task of launchpad.recent(); track task.id) {
                  <app-task-tile [task]="task" />
                }
              </div>
            }

            @if (!launchpad.favorites().length && !launchpad.recent().length) {
              <ion-text color="medium">
                <p data-testid="home-no-tiles">{{ t('home.noTiles') }}</p>
              </ion-text>
            } @else {
              <ion-text color="medium">
                <p class="hint">{{ t('home.hold') }}</p>
              </ion-text>
            }
          }
        }
      </ion-content>
    </ng-container>
  `,
  styles: `
    .search {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border: none;
      border-radius: 12px;
      background: var(--ion-background-color-step-50, #f2f2f2);
      color: var(--ion-text-color-step-400, #666666);
      font: inherit;
      font-size: 1rem;
      cursor: pointer;
    }
    .search ion-icon {
      font-size: 20px;
    }
    h3 {
      margin: 24px 0 12px;
      font-size: 0.9rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ion-color-medium);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 12px;
    }
    .empty {
      text-align: center;
      margin-top: 15vh;
    }
    .hint {
      margin-top: 24px;
      text-align: center;
      font-size: 0.85rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly launchpad = inject(LaunchpadService);

  constructor() {
    addIcons({ add, search });
  }
}
