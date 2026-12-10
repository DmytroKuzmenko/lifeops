import type { Instant } from './types';

/** Parses an instant to epoch milliseconds. */
export function toMs(instant: Instant): number {
  return Date.parse(instant);
}

/** Normalizes any ISO-8601 string or epoch ms to the canonical UTC form `YYYY-MM-DDTHH:mm:ss.sssZ`. */
export function toInstant(value: Instant | number): Instant {
  return new Date(value).toISOString();
}
