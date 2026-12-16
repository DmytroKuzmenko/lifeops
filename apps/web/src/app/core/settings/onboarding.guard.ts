import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { BackupService } from '../data/backup.service';
import { SettingsService } from './settings.service';

/**
 * First run (V0-SCOPE F9): a new user chooses between an empty start and demo data.
 * Anyone who already completed onboarding, or already has data, goes straight in.
 */
export const onboardingGuard: CanActivateFn = async () => {
  const settings = inject(SettingsService);
  const backup = inject(BackupService);
  const router = inject(Router);
  try {
    if ((await settings.isOnboardingCompleted()) || !(await backup.isEmpty())) {
      return true;
    }
  } catch {
    // Storage unavailable: do not block the app behind the welcome page.
    return true;
  }
  return router.parseUrl('/welcome');
};
