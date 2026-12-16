import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { ToastController } from '@ionic/angular/toast-controller';
import { TranslocoService } from '@jsverse/transloco';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppUpdateService } from './app-update.service';

interface ToastOptions {
  message: string;
  buttons: { text: string; handler: () => void }[];
}

let versionUpdates: Subject<VersionEvent>;
let checkForUpdate: ReturnType<typeof vi.fn>;
let created: ToastOptions[];
let reload: ReturnType<typeof vi.fn>;
let visibility: DocumentVisibilityState;
let listeners: Record<string, () => void>;

function setup(isEnabled = true) {
  versionUpdates = new Subject();
  checkForUpdate = vi.fn().mockResolvedValue(false);
  created = [];
  reload = vi.fn();
  visibility = 'visible';
  listeners = {};
  const document = {
    get visibilityState() {
      return visibility;
    },
    addEventListener: (type: string, listener: () => void) => (listeners[type] = listener),
    querySelectorAll: () => [],
    getElementById: () => null,
    location: { reload },
  } as unknown as Document;

  TestBed.configureTestingModule({
    providers: [
      {
        provide: SwUpdate,
        useValue: { isEnabled, versionUpdates, unrecoverable: new Subject(), checkForUpdate },
      },
      {
        provide: ToastController,
        useValue: {
          create: async (options: ToastOptions) => {
            created.push(options);
            return { present: async () => undefined };
          },
        },
      },
      { provide: TranslocoService, useValue: { translate: (key: string) => key } },
      { provide: DOCUMENT, useValue: document },
    ],
  });
  return TestBed.inject(AppUpdateService);
}

beforeEach(() => TestBed.resetTestingModule());

describe('AppUpdateService', () => {
  it('does nothing when the service worker is disabled (dev mode)', () => {
    setup(false).start();
    expect(checkForUpdate).not.toHaveBeenCalled();
  });

  it('checks for an update on start and when the app comes back to the foreground', () => {
    setup().start();
    expect(checkForUpdate).toHaveBeenCalledTimes(1);

    visibility = 'hidden';
    listeners['visibilitychange']?.();
    expect(checkForUpdate).toHaveBeenCalledTimes(1);

    visibility = 'visible';
    listeners['visibilitychange']?.();
    expect(checkForUpdate).toHaveBeenCalledTimes(2);
  });

  it('offers a reload once a new version is ready', async () => {
    setup().start();
    versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    await Promise.resolve();
    expect(created).toHaveLength(0);

    versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    await vi.waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]?.message).toBe('app.updateReady');

    created[0]?.buttons[0]?.handler();
    expect(reload).toHaveBeenCalled();
  });
});
