/** Id of the bottom tab bar. */
export const TAB_BAR_ID = 'app-tab-bar';

/** Id of the timer bar, shown above the tab bar while an execution is open. */
export const TIMER_BAR_ID = 'app-timer-bar';

/**
 * Where a toast should sit so it covers nothing important: above the visible page's floating
 * add button if there is one, otherwise above the timer bar, otherwise above the tab bar.
 * Ionic keeps previous pages in the DOM, marked `ion-page-hidden`.
 */
export function toastAnchor(document: Document): HTMLElement | string {
  const fab = Array.from(document.querySelectorAll<HTMLElement>('ion-fab')).find(
    (element) => !element.closest('.ion-page-hidden'),
  );
  if (fab) return fab;
  return document.getElementById(TIMER_BAR_ID) ? TIMER_BAR_ID : TAB_BAR_ID;
}
