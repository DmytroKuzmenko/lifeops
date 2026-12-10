import { describe, expect, it } from 'vitest';

import { formatClock } from './duration';

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [65, '1:05'],
    [3599, '59:59'],
    [3600, '1:00:00'],
    [3909, '1:05:09'],
    [36_000, '10:00:00'],
  ])('%i seconds → %s', (seconds, expected) => {
    expect(formatClock(seconds)).toBe(expected);
  });

  it('never shows negative time', () => {
    expect(formatClock(-5)).toBe('0:00');
  });
});
