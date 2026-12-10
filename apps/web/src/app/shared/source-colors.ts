import type { DurationSource } from '@lifeops/domain';

/** Ionic color per time source, used for badges so sources stay distinguishable (D-006). */
export const SOURCE_COLOR: Record<DurationSource, string> = {
  timer: 'primary',
  manual: 'tertiary',
  reconstructed: 'warning',
  estimated: 'medium',
};

export const SOURCE_ORDER: readonly DurationSource[] = [
  'timer',
  'manual',
  'reconstructed',
  'estimated',
];
