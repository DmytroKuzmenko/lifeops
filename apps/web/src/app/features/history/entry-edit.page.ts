import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonBadge } from '@ionic/angular/ion-badge';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonInput } from '@ionic/angular/ion-input';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonListHeader } from '@ionic/angular/ion-list-header';
import { IonNote } from '@ionic/angular/ion-note';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { NavController } from '@ionic/angular/nav-controller';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import {
  type Execution,
  type IntervalInput,
  type TimeSource,
  addDays,
  localDateOf,
  localTimeOf,
  zonedInstant,
} from '@lifeops/domain';

import { EXECUTION_REPOSITORY } from '../../core/data/tokens';
import { ActivityService } from '../../core/executions/activity.service';
import { HistoryService } from '../../core/executions/history.service';
import { formatHoursMinutes } from '../../core/format/duration';
import { TaskCatalogService } from '../../core/tasks/task-catalog.service';
import { FeedbackService } from '../../core/ui/feedback.service';
import { SOURCE_COLOR } from '../../shared/source-colors';

interface SegmentDraft {
  date: string;
  start: string;
  end: string;
  source: TimeSource;
  /** The running segment of an open execution; shown, not editable. */
  open: boolean;
}

/** Manual entry and editing of recorded time (V0-SCOPE F6). */
@Component({
  selector: 'app-entry-edit-page',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonFooter,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonBadge,
    IonNote,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-buttons slot="start">
            <ion-back-button defaultHref="/history" [text]="t('common.back')" />
          </ion-buttons>
          <ion-title>{{ isNew() ? t('entry.newTitle') : t('entry.editTitle') }}</ion-title>
          @if (editable()) {
            <ion-buttons slot="end">
              <ion-button (click)="save()" [strong]="true" data-testid="save-entry">
                {{ t('common.save') }}
              </ion-button>
            </ion-buttons>
          }
        </ion-toolbar>
      </ion-header>

      <ion-content>
        <ion-list>
          @if (isNew()) {
            <ion-item>
              <ion-select
                [label]="t('entry.task')"
                labelPlacement="stacked"
                [placeholder]="t('entry.chooseTask')"
                [value]="taskIdDraft()"
                (ionChange)="taskIdDraft.set($event.detail.value)"
                interface="action-sheet"
                [cancelText]="t('common.cancel')"
                data-testid="entry-task"
              >
                @for (task of catalog.active(); track task.id) {
                  <ion-select-option [value]="task.id">{{ task.title }}</ion-select-option>
                }
              </ion-select>
            </ion-item>
          } @else if (execution(); as current) {
            <ion-item lines="full">
              <ion-label>
                <h2 data-testid="entry-task-title">{{ catalog.find(current.taskId)?.title }}</h2>
              </ion-label>
            </ion-item>
            @if (!current.segments.length && current.completedAt) {
              <ion-item lines="none">
                <ion-label class="ion-text-wrap">
                  <p>
                    {{
                      t('entry.checkedOff', {
                        time: localTime(current.completedAt),
                        date: localDate(current.completedAt),
                      })
                    }}
                  </p>
                  @if (current.estimatedSeconds) {
                    <p>{{ t('entry.estimate', { duration: format(current.estimatedSeconds) }) }}</p>
                  }
                </ion-label>
              </ion-item>
            }
          }

          @for (draft of drafts(); track $index; let i = $index) {
            @if (drafts().length > 1) {
              <ion-list-header>
                <ion-label>{{ t('entry.segment', { index: i + 1 }) }}</ion-label>
              </ion-list-header>
            }
            <ion-item>
              <ion-input
                type="date"
                [label]="t('entry.date')"
                labelPlacement="stacked"
                [value]="draft.date"
                [disabled]="draft.open"
                (ionInput)="update(i, 'date', $event.detail.value)"
                data-testid="entry-date"
              />
              <ion-badge
                slot="end"
                [color]="colors[draft.source]"
                data-testid="entry-segment-source"
              >
                {{ t('history.source.' + draft.source) }}
              </ion-badge>
            </ion-item>
            <ion-item>
              <ion-input
                type="time"
                [label]="t('entry.start')"
                labelPlacement="stacked"
                [value]="draft.start"
                [disabled]="draft.open"
                (ionInput)="update(i, 'start', $event.detail.value)"
                data-testid="entry-start"
              />
              @if (draft.open) {
                <ion-note slot="end">{{ t('entry.runningSegment') }}</ion-note>
              } @else {
                <ion-input
                  type="time"
                  [label]="t('entry.end')"
                  labelPlacement="stacked"
                  [value]="draft.end"
                  (ionInput)="update(i, 'end', $event.detail.value)"
                  data-testid="entry-end"
                />
              }
            </ion-item>
            @if (!draft.open && draft.end && draft.start && draft.end < draft.start) {
              <ion-item lines="none">
                <ion-note data-testid="entry-next-day">{{ t('entry.nextDay') }}</ion-note>
              </ion-item>
            }
          }
        </ion-list>

        @if (!isNew() && execution()?.status === 'completed') {
          <div class="ion-padding">
            <ion-button
              expand="block"
              fill="clear"
              color="danger"
              (click)="confirmDelete()"
              data-testid="delete-entry"
            >
              {{ t('common.delete') }}
            </ion-button>
          </div>
        }
      </ion-content>
      @if (editable()) {
        <ion-footer>
          <ion-toolbar>
            <ion-button
              expand="block"
              class="ion-margin-horizontal"
              (click)="save()"
              data-testid="save-entry-bottom"
            >
              {{ t('common.save') }}
            </ion-button>
          </ion-toolbar>
        </ion-footer>
      }
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryEditPage {
  /** Route parameter on `/history/:id`. */
  readonly id = input<string>();
  /** Query parameter on `/history/new?taskId=…`. */
  readonly taskId = input<string>();

  protected readonly catalog = inject(TaskCatalogService);
  private readonly activity = inject(ActivityService);
  private readonly history = inject(HistoryService);
  private readonly executions = inject(EXECUTION_REPOSITORY);
  private readonly feedback = inject(FeedbackService);
  private readonly alerts = inject(AlertController);
  private readonly nav = inject(NavController);
  private readonly transloco = inject(TranslocoService);

  protected readonly colors = SOURCE_COLOR;
  protected readonly isNew = computed(() => !this.id());
  protected readonly execution = signal<Execution | undefined>(undefined);
  protected readonly taskIdDraft = signal<string | undefined>(undefined);
  protected readonly drafts = signal<SegmentDraft[]>([]);
  protected readonly editable = computed(() =>
    this.isNew() ? true : this.drafts().some((draft) => !draft.open),
  );
  private originals: SegmentDraft[] = [];

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) {
        void this.load(id);
      } else {
        this.taskIdDraft.set(this.taskId());
        this.drafts.set([this.defaultDraft()]);
      }
    });
  }

  protected update(index: number, field: 'date' | 'start' | 'end', value: unknown): void {
    this.drafts.update((list) =>
      list.map((draft, i) => (i === index ? { ...draft, [field]: String(value ?? '') } : draft)),
    );
  }

  protected localTime(instant: string): string {
    return localTimeOf(instant, this.history.timeZone());
  }

  protected localDate(instant: string): string {
    return localDateOf(instant, this.history.timeZone());
  }

  protected format(seconds: number): string {
    return formatHoursMinutes(seconds);
  }

  protected async save(): Promise<void> {
    try {
      const draft = await this.buildDraft();
      if (!draft) return;
      const overlaps = await this.activity.overlapsWith(draft);
      if (overlaps.length && !(await this.confirmOverlap(overlaps))) return;
      await this.activity.save(draft);
      await this.feedback.info('entry.saved');
      await this.nav.navigateBack('/history');
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  protected async confirmDelete(): Promise<void> {
    const id = this.id();
    if (!id) return;
    const confirmed = await this.ask(
      this.t('entry.deleteConfirmTitle'),
      this.t('entry.deleteConfirmMessage'),
      this.t('common.delete'),
    );
    if (!confirmed) return;
    try {
      await this.activity.remove(id);
      await this.feedback.info('entry.deleted');
      await this.nav.navigateBack('/history');
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  private async buildDraft(): Promise<Execution | undefined> {
    if (this.isNew()) {
      const taskId = this.taskIdDraft();
      const first = this.drafts()[0];
      if (!taskId) {
        await this.feedback.info('entry.taskRequired');
        return undefined;
      }
      return first ? this.activity.prepareManual(taskId, this.toInterval(first)) : undefined;
    }
    const changes = this.drafts()
      .map((draft, index) => ({ draft, index }))
      .filter(({ draft, index }) => !draft.open && !sameTimes(draft, this.originals[index]))
      .map(({ draft, index }) => ({ index, ...this.toInterval(draft) }));
    return this.activity.prepareEdit(this.requireId(), changes);
  }

  /** Local date and times to instants; an end before the start means the next day. */
  private toInterval(draft: SegmentDraft): IntervalInput {
    const zone = this.history.timeZone();
    const endDate = draft.end < draft.start ? addDays(draft.date, 1) : draft.date;
    return {
      start: zonedInstant(draft.date, draft.start, zone),
      end: zonedInstant(endDate, draft.end, zone),
    };
  }

  private async load(id: string): Promise<void> {
    const execution = await this.executions.get(id);
    this.execution.set(execution);
    const zone = this.history.timeZone();
    const drafts = (execution?.segments ?? []).map((segment) => ({
      date: localDateOf(segment.start, zone),
      start: localTimeOf(segment.start, zone),
      end: segment.end ? localTimeOf(segment.end, zone) : '',
      source: segment.source,
      open: segment.end === null,
    }));
    this.originals = drafts;
    this.drafts.set(drafts);
  }

  private defaultDraft(): SegmentDraft {
    const zone = this.history.timeZone();
    const now = Date.now();
    const start = now - 30 * 60_000;
    return {
      date: localDateOf(start, zone),
      start: localTimeOf(start, zone),
      end: localTimeOf(now, zone),
      source: 'manual',
      open: false,
    };
  }

  private confirmOverlap(overlaps: Execution[]): Promise<boolean> {
    const titles = overlaps.map((e) => this.catalog.find(e.taskId)?.title ?? '…').join(', ');
    return this.ask(
      this.t('entry.overlapTitle'),
      this.t('entry.overlapMessage', { titles }),
      this.t('entry.saveAnyway'),
    );
  }

  private async ask(header: string, message: string, confirmText: string): Promise<boolean> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: this.t('common.cancel'), role: 'cancel' },
        { text: confirmText, role: 'confirm' },
      ],
    });
    await alert.present();
    return (await alert.onDidDismiss()).role === 'confirm';
  }

  private requireId(): string {
    const id = this.id();
    if (!id) throw new Error('No execution id');
    return id;
  }

  private t(key: string, params?: Record<string, unknown>): string {
    return this.transloco.translate(key, params);
  }
}

function sameTimes(a: SegmentDraft, b: SegmentDraft | undefined): boolean {
  return !!b && a.date === b.date && a.start === b.start && a.end === b.end;
}
