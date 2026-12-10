import type { Settings } from '@lifeops/domain';

import type { Language } from '../i18n/language';

export function defaultSettings(locale: Language, timeZone: string): Settings {
  return { locale, timeZone, defaultHorizonDays: 3, onboardingCompleted: false };
}

/** The device's IANA time zone, falling back to UTC. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
