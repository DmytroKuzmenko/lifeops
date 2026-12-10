import { describe, expect, it } from 'vitest';

import { defaultSettings } from './default-settings';

describe('defaultSettings', () => {
  it('builds first-run settings for the device', () => {
    expect(defaultSettings('de', 'Europe/Berlin')).toEqual({
      locale: 'de',
      timeZone: 'Europe/Berlin',
      defaultHorizonDays: 3,
      onboardingCompleted: false,
    });
  });
});
