/** Id of the bottom tab bar. */
export const TAB_BAR_ID = 'app-tab-bar';

/** Id of the timer bar, shown above the tab bar while an execution is open. */
export const TIMER_BAR_ID = 'app-timer-bar';

/** Toasts sit above the timer bar when it is visible, otherwise above the tab bar. */
export function toastAnchor(document: Document): string {
  return document.getElementById(TIMER_BAR_ID) ? TIMER_BAR_ID : TAB_BAR_ID;
}
