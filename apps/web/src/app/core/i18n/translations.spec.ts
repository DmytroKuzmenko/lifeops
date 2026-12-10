import { describe, expect, it } from 'vitest';

import de from '../../../../public/i18n/de.json';
import en from '../../../../public/i18n/en.json';

function keysOf(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('translations', () => {
  it('German has exactly the same keys as English', () => {
    expect(keysOf(de).sort()).toEqual(keysOf(en).sort());
  });

  it('has no empty strings', () => {
    for (const [name, file] of Object.entries({ en, de })) {
      const empty = keysOf(file).filter((key) => {
        const value = key
          .split('.')
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], file);
        return typeof value !== 'string' || value.trim() === '';
      });
      expect(empty, `${name}.json`).toEqual([]);
    }
  });
});
