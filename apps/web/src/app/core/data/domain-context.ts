import { InjectionToken } from '@angular/core';
import { v7 as uuidv7 } from 'uuid';

import type { DomainContext } from '@lifeops/domain';

/** Local-only user until accounts arrive in v1 (D-016). */
export const LOCAL_USER_ID = 'local';

/** Real clock and UUIDv7 ids for domain operations. Tests provide a fixed context instead. */
export const DOMAIN_CONTEXT = new InjectionToken<DomainContext>('DomainContext', {
  providedIn: 'root',
  factory: () => ({
    userId: LOCAL_USER_ID,
    now: () => new Date().toISOString(),
    newId: () => uuidv7(),
  }),
});
