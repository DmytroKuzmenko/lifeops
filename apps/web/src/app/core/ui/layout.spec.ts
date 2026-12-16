import { describe, expect, it } from 'vitest';

import { TAB_BAR_ID, TIMER_BAR_ID, toastAnchor } from './layout';

function page(html: string): Document {
  const doc = document.implementation.createHTMLDocument();
  doc.body.innerHTML = html;
  return doc;
}

describe('toastAnchor', () => {
  it('prefers the floating button of the visible page', () => {
    const doc = page(`
      <div class="ion-page ion-page-hidden"><ion-fab id="hidden"></ion-fab></div>
      <div class="ion-page"><ion-fab id="visible"></ion-fab></div>
      <div id="${TIMER_BAR_ID}"></div>`);
    expect((toastAnchor(doc) as HTMLElement).id).toBe('visible');
  });

  it('falls back to the timer bar, then the tab bar', () => {
    expect(toastAnchor(page(`<div id="${TIMER_BAR_ID}"></div>`))).toBe(TIMER_BAR_ID);
    expect(
      toastAnchor(page('<div class="ion-page ion-page-hidden"><ion-fab></ion-fab></div>')),
    ).toBe(TAB_BAR_ID);
  });
});
