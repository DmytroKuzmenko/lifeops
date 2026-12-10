import { describe, expect, it } from 'vitest';

import { addDays, localDateOf, localDayBounds, localTimeOf, zonedInstant } from '../src/time-zone';

const iso = (ms: number) => new Date(ms).toISOString();

describe('localDateOf', () => {
  it('uses the given time zone', () => {
    expect(localDateOf('2026-12-10T23:30:00Z', 'Europe/Berlin')).toBe('2026-12-11');
    expect(localDateOf('2026-12-10T23:30:00Z', 'UTC')).toBe('2026-12-10');
    expect(localDateOf('2026-12-10T03:00:00Z', 'America/New_York')).toBe('2026-12-09');
  });

  it('accepts epoch milliseconds', () => {
    expect(localDateOf(Date.parse('2026-12-10T12:00:00Z'), 'Europe/Kyiv')).toBe('2026-12-10');
  });
});

describe('localDayBounds', () => {
  it('returns local midnight to midnight as UTC instants', () => {
    const { startMs, endMs } = localDayBounds('2026-12-10', 'Europe/Berlin');
    expect(iso(startMs)).toBe('2026-12-09T23:00:00.000Z');
    expect(iso(endMs)).toBe('2026-12-10T23:00:00.000Z');
  });

  it('handles the 23-hour spring-forward day', () => {
    const { startMs, endMs } = localDayBounds('2026-03-29', 'Europe/Berlin');
    expect(iso(startMs)).toBe('2026-03-28T23:00:00.000Z');
    expect(iso(endMs)).toBe('2026-03-29T22:00:00.000Z');
    expect((endMs - startMs) / 3_600_000).toBe(23);
  });

  it('handles the 25-hour fall-back day', () => {
    const { startMs, endMs } = localDayBounds('2026-10-25', 'Europe/Berlin');
    expect(iso(startMs)).toBe('2026-10-24T22:00:00.000Z');
    expect(iso(endMs)).toBe('2026-10-25T23:00:00.000Z');
    expect((endMs - startMs) / 3_600_000).toBe(25);
  });

  it('works for zones west of UTC', () => {
    const { startMs } = localDayBounds('2026-12-10', 'America/New_York');
    expect(iso(startMs)).toBe('2026-12-10T05:00:00.000Z');
  });
});

describe('addDays', () => {
  it('moves across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('zonedInstant', () => {
  it('turns a local date and time into a UTC instant', () => {
    expect(zonedInstant('2026-12-10', '09:30', 'Europe/Berlin')).toBe('2026-12-10T08:30:00.000Z');
    expect(zonedInstant('2026-07-10', '09:30', 'Europe/Berlin')).toBe('2026-07-10T07:30:00.000Z');
    expect(zonedInstant('2026-12-10', '00:00', 'America/New_York')).toBe(
      '2026-12-10T05:00:00.000Z',
    );
  });

  it('moves a time that does not exist (spring forward) past the gap', () => {
    // 02:30 does not exist in Berlin on 2026-03-29; clocks jump from 02:00 to 03:00.
    expect(zonedInstant('2026-03-29', '02:30', 'Europe/Berlin')).toBe('2026-03-29T01:30:00.000Z');
  });

  it('picks the first occurrence of a repeated time (fall back)', () => {
    // 02:30 happens twice in Berlin on 2026-10-25; the first one is still CEST (+2).
    expect(zonedInstant('2026-10-25', '02:30', 'Europe/Berlin')).toBe('2026-10-25T00:30:00.000Z');
  });
});

describe('localTimeOf', () => {
  it('formats the local wall-clock time as HH:mm', () => {
    expect(localTimeOf('2026-12-10T08:30:59.000Z', 'Europe/Berlin')).toBe('09:30');
    expect(localTimeOf('2026-12-10T23:05:00.000Z', 'Europe/Berlin')).toBe('00:05');
  });
});
