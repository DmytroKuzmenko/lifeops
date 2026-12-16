import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { AlertController } from '@ionic/angular/alert-controller';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonChip } from '@ionic/angular/ion-chip';
import { IonContent } from '@ionic/angular/ion-content';
import { IonFooter } from '@ionic/angular/ion-footer';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonInput } from '@ionic/angular/ion-input';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonNote } from '@ionic/angular/ion-note';
import { IonSegment } from '@ionic/angular/ion-segment';
import { IonSegmentButton } from '@ionic/angular/ion-segment-button';
import { IonText } from '@ionic/angular/ion-text';
import { IonTitle } from '@ionic/angular/ion-title';
import { IonToggle } from '@ionic/angular/ion-toggle';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { NavController } from '@ionic/angular/nav-controller';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, closeCircle } from 'ionicons/icons';

import type { NewTaskInput, TaskMode } from '@lifeops/domain';

import { TaskCatalogService } from '../../core/tasks/task-catalog.service';
import { FeedbackService } from '../../core/ui/feedback.service';

function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { required: true };
}

function wholeMinutes(control: AbstractControl<number | string | null>): ValidationErrors | null {
  const value = control.value;
  if (value === null || value === '') return null;
  const minutes = Number(value);
  return Number.isInteger(minutes) && minutes >= 1 ? null : { minutes: true };
}

@Component({
  selector: 'app-task-edit-page',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonFooter,
    IonList,
    IonItem,
    IonInput,
    IonLabel,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonToggle,
    IonChip,
    IonIcon,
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
          <ion-title>{{ isNew() ? t('tasks.newTitle') : t('tasks.editTitle') }}</ion-title>
          <ion-buttons slot="end">
            <ion-button (click)="save()" [strong]="true" data-testid="save-task">
              {{ t('common.save') }}
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>

      <ion-content>
        <form [formGroup]="form" (ngSubmit)="save()">
          <ion-list>
            <ion-item>
              <ion-input
                formControlName="title"
                [label]="t('tasks.form.title')"
                labelPlacement="stacked"
                [placeholder]="t('tasks.form.titlePlaceholder')"
                [errorText]="t('tasks.form.titleRequired')"
                autocapitalize="sentences"
                enterkeyhint="done"
                data-testid="task-title"
              />
            </ion-item>

            <ion-item lines="none">
              <ion-input
                [label]="t('tasks.form.aliases')"
                labelPlacement="stacked"
                [placeholder]="t('tasks.form.aliasesPlaceholder')"
                [helperText]="t('tasks.form.aliasesHelp')"
                [value]="aliasDraft()"
                (ionInput)="aliasDraft.set($event.detail.value ?? '')"
                (keydown.enter)="$event.preventDefault(); addAlias()"
                enterkeyhint="enter"
                data-testid="alias-input"
              />
              <ion-button
                slot="end"
                fill="clear"
                (click)="addAlias()"
                [attr.aria-label]="t('tasks.form.addAlias')"
              >
                <ion-icon aria-hidden="true" slot="icon-only" name="add" />
              </ion-button>
            </ion-item>
            @if (aliases().length) {
              <div class="ion-padding-horizontal" data-testid="alias-chips">
                @for (alias of aliases(); track alias) {
                  <ion-chip>
                    <ion-label>{{ alias }}</ion-label>
                    <ion-icon
                      name="close-circle"
                      role="button"
                      tabindex="0"
                      [attr.aria-label]="t('tasks.form.removeAlias', { alias })"
                      (click)="removeAlias(alias)"
                      (keydown.enter)="removeAlias(alias)"
                    />
                  </ion-chip>
                }
              </div>
            }

            <ion-item lines="none">
              <ion-label>
                {{ t('tasks.form.defaultMode') }}
                <p>{{ t('tasks.form.defaultModeHelp') }}</p>
              </ion-label>
            </ion-item>
            <ion-item>
              <ion-segment formControlName="defaultMode" data-testid="task-mode">
                <ion-segment-button value="timer" data-testid="mode-timer">
                  <ion-label>{{ t('tasks.mode.timer') }}</ion-label>
                </ion-segment-button>
                <ion-segment-button value="check" data-testid="mode-check">
                  <ion-label>{{ t('tasks.mode.check') }}</ion-label>
                </ion-segment-button>
              </ion-segment>
            </ion-item>

            <ion-item>
              <ion-input
                formControlName="durationMinutes"
                type="number"
                inputmode="numeric"
                min="1"
                step="1"
                [label]="t('tasks.form.duration')"
                labelPlacement="stacked"
                [helperText]="t('tasks.form.durationHelp')"
                [errorText]="t('tasks.form.durationInvalid')"
                data-testid="task-duration"
              />
            </ion-item>

            <ion-item>
              <ion-toggle formControlName="isFavorite" data-testid="task-favorite">
                {{ t('tasks.form.favorite') }}
              </ion-toggle>
            </ion-item>
          </ion-list>
          <button type="submit" hidden></button>
        </form>

        @if (task(); as current) {
          <div class="ion-padding">
            @if (current.archivedAt) {
              <ion-button
                expand="block"
                fill="outline"
                (click)="restore()"
                data-testid="restore-task"
              >
                {{ t('tasks.restore') }}
              </ion-button>
            } @else {
              <ion-button
                expand="block"
                fill="outline"
                (click)="archive()"
                data-testid="archive-task"
              >
                {{ t('tasks.archive') }}
              </ion-button>
            }
            @if (canDelete()) {
              <ion-button
                expand="block"
                fill="clear"
                color="danger"
                (click)="confirmDelete()"
                data-testid="delete-task"
              >
                {{ t('common.delete') }}
              </ion-button>
            } @else if (canDelete() === false) {
              <ion-text color="medium">
                <ion-note class="ion-text-center" data-testid="history-hint">
                  <p>{{ t('tasks.historyHint') }}</p>
                </ion-note>
              </ion-text>
            }
          </div>
        }
      </ion-content>
      <ion-footer>
        <ion-toolbar>
          <ion-button
            expand="block"
            class="ion-margin-horizontal"
            (click)="save()"
            data-testid="save-task-bottom"
          >
            {{ t('common.save') }}
          </ion-button>
        </ion-toolbar>
      </ion-footer>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskEditPage {
  /** Route parameter; absent on `/tasks/new`. */
  readonly id = input<string>();

  private readonly catalog = inject(TaskCatalogService);
  private readonly feedback = inject(FeedbackService);
  private readonly nav = inject(NavController);
  private readonly alerts = inject(AlertController);
  private readonly transloco = inject(TranslocoService);

  protected readonly isNew = computed(() => !this.id());
  protected readonly task = computed(() => {
    const id = this.id();
    return id ? this.catalog.find(id) : undefined;
  });
  protected readonly canDelete = signal<boolean | undefined>(undefined);
  protected readonly aliases = signal<string[]>([]);
  protected readonly aliasDraft = signal('');

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, notBlank] }),
    defaultMode: new FormControl<TaskMode>('timer', { nonNullable: true }),
    durationMinutes: new FormControl<number | string | null>(null, [wholeMinutes]),
    isFavorite: new FormControl(false, { nonNullable: true }),
  });

  private initializedFor: string | null = null;

  constructor() {
    addIcons({ add, closeCircle });

    // Fill the form once per task; later catalog updates must not overwrite the user's edits.
    effect(() => {
      const task = this.task();
      if (!task || this.initializedFor === task.id) return;
      this.initializedFor = task.id;
      this.form.reset({
        title: task.title,
        defaultMode: task.defaultMode,
        durationMinutes: task.defaultDurationSeconds ? task.defaultDurationSeconds / 60 : null,
        isFavorite: task.isFavorite,
      });
      this.aliases.set([...task.aliases]);
      void this.catalog.canDelete(task.id).then((value) => this.canDelete.set(value));
    });
  }

  protected addAlias(): void {
    const alias = this.aliasDraft().trim().replace(/\s+/g, ' ');
    if (alias && !this.aliases().some((a) => a.toLowerCase() === alias.toLowerCase())) {
      this.aliases.update((list) => [...list, alias]);
    }
    this.aliasDraft.set('');
  }

  protected removeAlias(alias: string): void {
    this.aliases.update((list) => list.filter((a) => a !== alias));
  }

  protected async save(): Promise<void> {
    this.addAlias();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const minutes =
      value.durationMinutes === null || value.durationMinutes === ''
        ? null
        : Number(value.durationMinutes);
    const input: NewTaskInput = {
      title: value.title,
      aliases: this.aliases(),
      defaultMode: value.defaultMode,
      defaultDurationSeconds: minutes ? minutes * 60 : null,
      isFavorite: value.isFavorite,
    };
    const id = this.id();
    try {
      if (id) {
        await this.catalog.update(id, input);
      } else {
        await this.catalog.create(input);
      }
      await this.feedback.info('tasks.saved');
      await this.nav.navigateBack('/tasks');
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  protected async archive(): Promise<void> {
    await this.run(() => this.catalog.archive(this.requireId()), 'tasks.archived');
  }

  protected async restore(): Promise<void> {
    await this.run(() => this.catalog.restore(this.requireId()), 'tasks.restored');
  }

  protected async confirmDelete(): Promise<void> {
    const t = (key: string, params?: Record<string, string>) =>
      this.transloco.translate(key, params);
    const alert = await this.alerts.create({
      header: t('tasks.deleteConfirmTitle'),
      message: t('tasks.deleteConfirmMessage', { title: this.task()?.title ?? '' }),
      buttons: [
        { text: t('common.cancel'), role: 'cancel' },
        { text: t('common.delete'), role: 'destructive', cssClass: 'alert-button-danger' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role === 'destructive') {
      await this.run(() => this.catalog.remove(this.requireId()), 'tasks.deleted');
    }
  }

  private async run(action: () => Promise<unknown>, successKey: string): Promise<void> {
    try {
      await action();
      await this.feedback.info(successKey);
      await this.nav.navigateBack('/tasks');
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  private requireId(): string {
    const id = this.id();
    if (!id) throw new Error('No task id');
    return id;
  }
}
