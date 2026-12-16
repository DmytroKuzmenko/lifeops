import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslocoService } from '@jsverse/transloco';
import { filter } from 'rxjs';

import { toastAnchor } from '../ui/layout';

/**
 * Offers a reload when a new version has been downloaded (V0-SCOPE F10, D-031). Data lives in
 * IndexedDB and is untouched by an update. Checks run on start and whenever the app returns
 * to the foreground, since an installed PWA can stay open for days.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly toasts = inject(ToastController);
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private offered = false;

  start(): void {
    if (!this.updates.isEnabled) return;

    this.updates.versionUpdates
      .pipe(filter((event) => event.type === 'VERSION_READY'))
      .subscribe(() => void this.offerReload());
    // The cached app can no longer be served consistently: a reload fetches a fresh copy.
    this.updates.unrecoverable.subscribe(() => void this.offerReload());

    void this.check();
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') void this.check();
    });
  }

  private async check(): Promise<void> {
    try {
      await this.updates.checkForUpdate();
    } catch {
      // Offline or the server is unreachable: try again next time.
    }
  }

  private async offerReload(): Promise<void> {
    if (this.offered) return;
    this.offered = true;
    const toast = await this.toasts.create({
      message: this.transloco.translate('app.updateReady'),
      position: 'bottom',
      positionAnchor: toastAnchor(this.document),
      color: 'dark',
      buttons: [
        {
          text: this.transloco.translate('app.reload'),
          handler: () => this.document.location.reload(),
        },
      ],
    });
    await toast.present();
  }
}
