import { DOCUMENT, Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslocoService } from '@jsverse/transloco';

import { DomainError } from '@lifeops/domain';

import { toastAnchor } from './layout';

/** Short, translated toasts for confirmations and errors. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  info(key: string, params?: Record<string, unknown>): Promise<void> {
    return this.show(this.transloco.translate(key, params), 'dark');
  }

  /** Shows a domain error's translated message; anything else is logged and shown generically. */
  error(error: unknown): Promise<void> {
    if (!(error instanceof DomainError)) {
      console.error(error);
    }
    const key = error instanceof DomainError ? `errors.${error.code}` : 'errors.unknown';
    return this.show(this.transloco.translate(key), 'danger');
  }

  private async show(message: string, color: string): Promise<void> {
    const toast = await this.toasts.create({
      message,
      color,
      duration: 2500,
      position: 'bottom',
      positionAnchor: toastAnchor(this.document),
    });
    await toast.present();
  }
}
