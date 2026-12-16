import { Injectable, computed, inject } from '@angular/core';

import type { Settings } from '@lifeops/domain';

import { liveSignal } from '../data/live-signal';
import { SETTINGS_REPOSITORY } from '../data/tokens';
import { resolveInitialLanguage } from '../i18n/language';
import { defaultSettings, deviceTimeZone } from './default-settings';

/** Reactive access to the single settings record, created on first write. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly repository = inject(SETTINGS_REPOSITORY);
  private readonly stored = liveSignal(() => this.repository.get());

  /** Stored settings, or `null` before anything was saved. */
  readonly settings = computed(() => this.stored() ?? null);

  async update(patch: Partial<Settings>): Promise<Settings> {
    const current = (await this.repository.get()) ?? this.defaults();
    const next = { ...current, ...patch };
    await this.repository.save(next);
    return next;
  }

  async isOnboardingCompleted(): Promise<boolean> {
    return (await this.repository.get())?.onboardingCompleted ?? false;
  }

  completeOnboarding(): Promise<Settings> {
    return this.update({ onboardingCompleted: true });
  }

  private defaults(): Settings {
    const languages = globalThis.navigator?.languages ?? [];
    return defaultSettings(resolveInitialLanguage(null, languages), deviceTimeZone());
  }
}
