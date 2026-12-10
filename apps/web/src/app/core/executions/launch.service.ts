import { DOCUMENT, Injectable, inject } from '@angular/core';
import { ActionSheetController } from '@ionic/angular/action-sheet-controller';
import { AlertController } from '@ionic/angular/alert-controller';
import { NavController } from '@ionic/angular/nav-controller';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslocoService } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { checkmarkDone, close, createOutline, play, timeOutline } from 'ionicons/icons';

import { type Task, recordedSeconds } from '@lifeops/domain';

import { formatClock } from '../format/duration';
import { TaskCatalogService } from '../tasks/task-catalog.service';
import { FeedbackService } from '../ui/feedback.service';
import { toastAnchor } from '../ui/layout';
import { ActivityService } from './activity.service';

/**
 * User-facing launch flow on top of `ActivityService`: confirmation before switching timers
 * (D-019), Undo after a check-off, confirmation before discarding.
 */
@Injectable({ providedIn: 'root' })
export class LaunchService {
  private readonly activity = inject(ActivityService);
  private readonly catalog = inject(TaskCatalogService);
  private readonly feedback = inject(FeedbackService);
  private readonly alerts = inject(AlertController);
  private readonly actionSheets = inject(ActionSheetController);
  private readonly nav = inject(NavController);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  constructor() {
    addIcons({ checkmarkDone, close, createOutline, play, timeOutline });
  }

  /** One tap: run the task's default mode (D-024). */
  launch(task: Task): Promise<void> {
    return task.defaultMode === 'check' ? this.checkOff(task) : this.startTimer(task);
  }

  /** Long press: offer every way to record the task (D-024). */
  async chooseAction(task: Task): Promise<void> {
    const sheet = await this.actionSheets.create({
      header: task.title,
      buttons: [
        {
          text: this.t('actions.startTimer'),
          icon: 'play',
          handler: () => void this.startTimer(task),
        },
        {
          text: this.t('actions.checkOff'),
          icon: 'checkmark-done',
          handler: () => void this.checkOff(task),
        },
        {
          text: this.t('actions.manualEntry'),
          icon: 'time-outline',
          handler: () =>
            void this.nav.navigateForward(['/history/new'], { queryParams: { taskId: task.id } }),
        },
        {
          text: this.t('actions.edit'),
          icon: 'create-outline',
          handler: () => void this.nav.navigateForward(['/tasks', task.id]),
        },
        { text: this.t('common.cancel'), icon: 'close', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async startTimer(task: Task): Promise<void> {
    try {
      const open = this.activity.open();
      if (!open) {
        await this.activity.start(task.id);
        return;
      }
      if (open.taskId === task.id) {
        await this.feedback.info('timer.alreadyRunning', { title: task.title });
        return;
      }
      const current = this.catalog.find(open.taskId)?.title ?? '…';
      const confirmed = await this.confirm(
        'timer.switchTitle',
        this.t('timer.switchMessage', { current, next: task.title }),
        'timer.switchConfirm',
      );
      if (confirmed) {
        await this.activity.switchTo(task.id);
      }
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  async checkOff(task: Task): Promise<void> {
    try {
      const execution = await this.activity.checkOff(task.id);
      const toast = await this.toasts.create({
        message: this.t('timer.checkedOff', { title: task.title }),
        duration: 5000,
        position: 'bottom',
        positionAnchor: toastAnchor(this.document),
        color: 'dark',
        buttons: [
          {
            text: this.t('timer.undo'),
            role: 'cancel',
            handler: () => {
              void this.activity.undo(execution.id).then(() => this.feedback.info('timer.undone'));
            },
          },
        ],
      });
      await toast.present();
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  async pause(): Promise<void> {
    await this.run(() => this.activity.pause());
  }

  async resume(): Promise<void> {
    await this.run(() => this.activity.resume());
  }

  async stop(): Promise<void> {
    try {
      const stopped = await this.activity.stop();
      await this.feedback.info('timer.stopped', {
        title: this.catalog.find(stopped.taskId)?.title ?? '',
        duration: formatClock(recordedSeconds(stopped, Date.now())),
      });
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  async discard(): Promise<void> {
    const open = this.activity.open();
    if (!open) return;
    const title = this.catalog.find(open.taskId)?.title ?? '';
    const confirmed = await this.confirm(
      'timer.discardTitle',
      this.t('timer.discardMessage', { title }),
      'timer.discard',
    );
    if (confirmed) {
      await this.run(() => this.activity.discard(), 'timer.discarded');
    }
  }

  private async run(action: () => Promise<unknown>, successKey?: string): Promise<void> {
    try {
      await action();
      if (successKey) await this.feedback.info(successKey);
    } catch (error) {
      await this.feedback.error(error);
    }
  }

  private async confirm(headerKey: string, message: string, confirmKey: string): Promise<boolean> {
    const alert = await this.alerts.create({
      header: this.t(headerKey),
      message,
      buttons: [
        { text: this.t('common.cancel'), role: 'cancel' },
        { text: this.t(confirmKey), role: 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'confirm';
  }

  private t(key: string, params?: Record<string, unknown>): string {
    return this.transloco.translate(key, params);
  }
}
