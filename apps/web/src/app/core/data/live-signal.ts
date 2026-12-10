import { DestroyRef, type Signal, inject, signal } from '@angular/core';
import { liveQuery } from 'dexie';

/**
 * Exposes a Dexie live query as a signal: it re-runs whenever the IndexedDB tables it read
 * change, including changes from other tabs. `undefined` until the first result arrives.
 * Must be called in an injection context.
 */
export function liveSignal<T>(query: () => Promise<T>): Signal<T | undefined> {
  const value = signal<T | undefined>(undefined);
  const subscription = liveQuery(query).subscribe({
    next: (result) => value.set(result),
    error: (error: unknown) => console.error('Live query failed', error),
  });
  inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
  return value.asReadonly();
}
