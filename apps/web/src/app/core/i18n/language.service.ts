import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { Language, resolveInitialLanguage } from './language';

const STORAGE_KEY = 'lifeops.language';

/**
 * Owns the active UI language (D-025).
 *
 * The choice is kept in localStorage for now; it moves to the settings store
 * together with the rest of persistence (V0-SCOPE step 3).
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<Language>('en');

  readonly language = this.current.asReadonly();

  init(): void {
    const browserLanguages = this.document.defaultView?.navigator.languages ?? [];
    this.apply(resolveInitialLanguage(this.readStored(), browserLanguages));
  }

  use(language: Language): void {
    this.apply(language);
    this.writeStored(language);
  }

  private apply(language: Language): void {
    this.current.set(language);
    this.transloco.setActiveLang(language);
    this.document.documentElement.lang = language;
  }

  private readStored(): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  private writeStored(language: Language): void {
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Storage can be unavailable (private mode, blocked site data); the choice then lasts for the session.
    }
  }
}
