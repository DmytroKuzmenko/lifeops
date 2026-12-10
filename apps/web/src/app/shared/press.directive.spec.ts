import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PressDirective } from './press.directive';

@Component({
  imports: [PressDirective],
  template: `<button
    appPress
    (appTap)="taps = taps + 1"
    (appLongPress)="longs = longs + 1"
  ></button>`,
})
class HostComponent {
  taps = 0;
  longs = 0;
}

function setup() {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
  const pointer = (type: string, x = 0, y = 0) =>
    button.dispatchEvent(
      new PointerEvent(type, { button: 0, clientX: x, clientY: y, bubbles: true }),
    );
  return { host: fixture.componentInstance, button, pointer };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('PressDirective', () => {
  it('emits a tap for a short press', () => {
    const { host, button, pointer } = setup();
    pointer('pointerdown');
    vi.advanceTimersByTime(200);
    pointer('pointerup');
    button.click();
    expect([host.taps, host.longs]).toEqual([1, 0]);
  });

  it('emits only a long press when held, swallowing the following click', () => {
    const { host, button, pointer } = setup();
    pointer('pointerdown');
    vi.advanceTimersByTime(500);
    pointer('pointerup');
    button.click();
    expect([host.taps, host.longs]).toEqual([0, 1]);

    button.click();
    expect(host.taps).toBe(1);
  });

  it('cancels the long press when the finger moves (scrolling)', () => {
    const { host, pointer } = setup();
    pointer('pointerdown', 0, 0);
    pointer('pointermove', 0, 30);
    vi.advanceTimersByTime(600);
    expect(host.longs).toBe(0);
  });

  it('treats contextmenu as a long press once and prevents the native menu', () => {
    const { host, button, pointer } = setup();
    pointer('pointerdown');
    vi.advanceTimersByTime(500);
    const event = new Event('contextmenu', { cancelable: true });
    button.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(host.longs).toBe(1);
  });
});
