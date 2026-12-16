import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFab } from '@ionic/angular/ion-fab';
import { IonFabButton } from '@ionic/angular/ion-fab-button';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInfiniteScroll } from '@ionic/angular/ion-infinite-scroll';
import { IonInfiniteScrollContent } from '@ionic/angular/ion-infinite-scroll-content';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonText } from '@ionic/angular/ion-text';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { type Translation, TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add } from 'ionicons/icons';

import {
  type Execution,
  type LocalDate,
  addDays,
  localDateOf,
  localTimeOf,
  recordedSeconds,
  sourcesOf,
} from '@lifeops/domain';

import { HistoryService } from '../../core/executions/history.service';
import { formatHoursMinutes } from '../../core/format/duration';
import { LanguageService } from '../../core/i18n/language.service';
import { TaskCatalogService } from '../../core/tasks/task-catalog.service';
import { SOURCE_COLOR, SOURCE_ORDER } from '../../shared/source-colors';

type Translate = (key: string, params?: Translation) => string;

const PAGE_DAYS = 7;

/** History feed (V0-SCOPE F7): one list per local day with totals by time source. */
@Component({
  selector: 'app-history-page',
  imports: [
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonBadge,
    IonText,
    IonFab,
    IonFabButton,
    IonIcon,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-title>{{ t('history.title') }}</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content>
        @if (history.loaded()) {
          @if (visibleDays().length) {
            @for (day of visibleDays(); track day.date) {
              <section data-testid="history-day">
                <ion-list-header>
                  <ion-label>
                    <h2 data-testid="day-label">{{ dayLabel(day.date, t) }}</h2>
                    <p data-testid="day-total">{{ totalLine(day.date, t) }}</p>
                  </ion-label>
                </ion-list-header>
                <ion-list>
                  @for (execution of day.executions; track execution.id) {
                    <ion-item
                      [routerLink]="['/history', execution.id]"
                      [detail]="false"
                      data-testid="history-entry"
                    >
                      <ion-label>
                        <h3>{{ title(execution) }}</h3>
                        <p data-testid="entry-time">{{ timeLine(execution, t) }}</p>
                      </ion-label>
                      <div slot="end" class="end">
                        <span class="duration" data-testid="entry-duration">{{
                          duration(execution)
                        }}</span>
                        <span class="badges">
                          @if (execution.status !== 'completed') {
                            <ion-badge color="success">{{
                              t('history.' + execution.status)
                            }}</ion-badge>
                          }
                          @for (source of sourcesOf(execution); track source) {
                            <ion-badge [color]="colors[source]" data-testid="entry-source">
                              {{ t('history.source.' + source) }}
                            </ion-badge>
                          }
                        </span>
                      </div>
                    </ion-item>
                  }
                </ion-list>
              </section>
            }
            <div class="fab-spacer"></div>
            <ion-infinite-scroll (ionInfinite)="more($event)" [disabled]="limit() >= days().length">
              <ion-infinite-scroll-content />
            </ion-infinite-scroll>
          } @else {
            <ion-text color="medium">
              <p class="ion-padding" data-testid="history-empty">{{ t('history.empty') }}</p>
            </ion-text>
          }
        }
        <ion-fab slot="fixed" vertical="bottom" horizontal="end">
          <ion-fab-button
            routerLink="/history/new"
            [attr.aria-label]="t('history.add')"
            data-testid="add-entry"
          >
            <ion-icon aria-hidden="true" name="add" />
          </ion-fab-button>
        </ion-fab>
      </ion-content>
    </ng-container>
  `,
  styles: `
    .end {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
    }
    /* Keeps the last entry clear of the floating add button. */
    .fab-spacer {
      height: 88px;
    }
    .duration {
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    .badges {
      display: flex;
      gap: 4px;
    }
    ion-list-header p {
      margin: 2px 0 0;
      font-size: 0.85rem;
      color: var(--ion-color-medium);
      text-transform: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryPage {
  protected readonly history = inject(HistoryService);
  private readonly catalog = inject(TaskCatalogService);
  private readonly language = inject(LanguageService);

  protected readonly colors = SOURCE_COLOR;
  protected readonly sourcesOf = sourcesOf;
  protected readonly limit = signal(PAGE_DAYS);
  protected readonly days = this.history.days;
  protected readonly visibleDays = computed(() => this.days().slice(0, this.limit()));

  constructor() {
    addIcons({ add });
  }

  protected more(event: Event): void {
    this.limit.update((n) => n + PAGE_DAYS);
    void (event.target as HTMLElement & { complete(): Promise<void> }).complete();
  }

  protected title(execution: Execution): string {
    return this.catalog.find(execution.taskId)?.title ?? '…';
  }

  protected dayLabel(date: LocalDate, t: Translate): string {
    const today = localDateOf(Date.now(), this.history.timeZone());
    if (date === today) return t('history.today');
    if (date === addDays(today, -1)) return t('history.yesterday');
    const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
    return new Intl.DateTimeFormat(this.language.language(), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(Date.UTC(y, m - 1, d));
  }

  protected totalLine(date: LocalDate, t: Translate): string {
    const { seconds } = this.history.summary(date);
    const parts = SOURCE_ORDER.filter((source) => seconds[source] > 0).map(
      (source) =>
        `${formatHoursMinutes(seconds[source])} ${t('history.source.' + source).toLowerCase()}`,
    );
    return parts.length ? parts.join(' · ') : t('history.noTime');
  }

  protected timeLine(execution: Execution, t: Translate): string {
    const zone = this.history.timeZone();
    const first = execution.segments[0];
    const last = execution.segments.at(-1);
    if (!first || !last) {
      return execution.completedAt
        ? t('history.checkedOffAt', { time: localTimeOf(execution.completedAt, zone) })
        : '';
    }
    const range = `${localTimeOf(first.start, zone)}–${last.end ? localTimeOf(last.end, zone) : '…'}`;
    return execution.segments.length > 1
      ? `${range} · ${t('history.parts', { count: execution.segments.length })}`
      : range;
  }

  protected duration(execution: Execution): string {
    if (execution.segments.length) {
      return formatHoursMinutes(recordedSeconds(execution, Date.now()));
    }
    return execution.estimatedSeconds ? `~${formatHoursMinutes(execution.estimatedSeconds)}` : '';
  }
}
