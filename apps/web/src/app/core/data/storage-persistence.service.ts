import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

export type PersistenceState = 'unknown' | 'persisted' | 'best-effort' | 'unsupported';

/**
 * Asks the browser not to evict LifeOps data under storage pressure (D-016, V0-SCOPE F10).
 * Installed PWAs on Android are usually granted; otherwise data is kept "best effort".
 */
@Injectable({ providedIn: 'root' })
export class StoragePersistenceService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<PersistenceState>('unknown');

  readonly state = this.current.asReadonly();

  async request(): Promise<PersistenceState> {
    const storage = this.document.defaultView?.navigator.storage;
    let state: PersistenceState;
    if (!storage?.persist || !storage.persisted) {
      state = 'unsupported';
    } else {
      try {
        state =
          (await storage.persisted()) || (await storage.persist()) ? 'persisted' : 'best-effort';
      } catch {
        state = 'best-effort';
      }
    }
    this.current.set(state);
    return state;
  }
}
