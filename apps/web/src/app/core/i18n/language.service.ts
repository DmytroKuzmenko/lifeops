import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { SETTINGS_REPOSITORY } from '../data/tokens';
import { defaultSettings, deviceTimeZone } from '../settings/default-settings';
import { FALLBACK_LANGUAGE, type Language, resolveInitialLanguage } from './language';

/** Where v0's first build kept the choice; migrated into settings on startup. */
const LEGACY_STORAGE_KEY = 'lifeops.language';

/**
 * Owns the active UI language (D-025). An explicit choice is stored in the settings record;
 * until the user chooses, the language follows the browser.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly settings = inject(SETTINGS_REPOSITORY);
  private readonly current = signal<Language>(FALLBACK_LANGUAGE);

  readonly language = this.current.asReadonly();

  async init(): Promise<void> {
    const browserLanguages = this.document.defaultView?.navigator.languages ?? [];
    try {
      const stored = await this.settings.get();
      if (stored) {
        this.apply(stored.locale);
        return;
      }
      const legacy = this.takeLegacyChoice();
      const language = resolveInitialLanguage(legacy, browserLanguages);
      this.apply(language);
      if (legacy) {
        await this.settings.save(defaultSettings(language, deviceTimeZone()));
      }
    } catch {
      // Storage unavailable (e.g. blocked site data): still start in a sensible language.
      this.apply(resolveInitialLanguage(null, browserLanguages));
    }
  }

  async use(language: Language): Promise<void> {
    this.apply(language);
    const current = (await this.settings.get()) ?? defaultSettings(language, deviceTimeZone());
    await this.settings.save({ ...current, locale: language });
  }

  private apply(language: Language): void {
    this.current.set(language);
    this.transloco.setActiveLang(language);
    this.document.documentElement.lang = language;
  }

  private takeLegacyChoice(): string | null {
    try {
      const storage = this.document.defaultView?.localStorage;
      const value = storage?.getItem(LEGACY_STORAGE_KEY) ?? null;
      storage?.removeItem(LEGACY_STORAGE_KEY);
      return value;
    } catch {
      return null;
    }
  }
}
