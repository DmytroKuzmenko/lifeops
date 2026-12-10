import { describe, expect, it } from 'vitest';

import { isSupportedLanguage, resolveInitialLanguage } from './language';

describe('resolveInitialLanguage', () => {
  it('prefers a stored supported choice over browser languages', () => {
    expect(resolveInitialLanguage('de', ['en-US'])).toBe('de');
  });

  it('ignores an unsupported stored value', () => {
    expect(resolveInitialLanguage('fr', ['de-DE'])).toBe('de');
  });

  it('matches browser languages by primary subtag', () => {
    expect(resolveInitialLanguage(null, ['de-AT', 'en'])).toBe('de');
  });

  it('takes the first supported browser language in order', () => {
    expect(resolveInitialLanguage(null, ['uk-UA', 'ru', 'en-GB', 'de'])).toBe('en');
  });

  it('falls back to English', () => {
    expect(resolveInitialLanguage(null, ['uk-UA'])).toBe('en');
    expect(resolveInitialLanguage(null, [])).toBe('en');
  });
});

describe('isSupportedLanguage', () => {
  it('accepts only supported codes', () => {
    expect(isSupportedLanguage('en')).toBe(true);
    expect(isSupportedLanguage('de')).toBe(true);
    expect(isSupportedLanguage('EN')).toBe(false);
    expect(isSupportedLanguage(undefined)).toBe(false);
  });
});
