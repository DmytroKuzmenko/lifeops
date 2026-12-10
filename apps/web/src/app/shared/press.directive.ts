import { Directive, output } from '@angular/core';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 10;

/**
 * Distinguishes a tap from a long press (D-024). Emits `appTap` or `appLongPress`, never both.
 * Android's long-press `contextmenu` event and the keyboard context-menu key also count as a
 * long press, which keeps the alternatives reachable without a pointer.
 */
@Directive({
  selector: '[appPress]',
  host: {
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'cancelTimer()',
    '(pointercancel)': 'cancelTimer()',
    '(pointerleave)': 'cancelTimer()',
    '(contextmenu)': 'onContextMenu($event)',
    '(click)': 'onClick()',
  },
})
export class PressDirective {
  readonly appTap = output<void>();
  readonly appLongPress = output<void>();

  private timer: ReturnType<typeof setTimeout> | undefined;
  private longPressed = false;
  private startX = 0;
  private startY = 0;

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.longPressed = false;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.cancelTimer();
    this.timer = setTimeout(() => this.fireLongPress(), LONG_PRESS_MS);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (Math.hypot(event.clientX - this.startX, event.clientY - this.startY) > MOVE_TOLERANCE_PX) {
      this.cancelTimer();
    }
  }

  protected onContextMenu(event: Event): void {
    event.preventDefault();
    if (!this.longPressed) {
      this.fireLongPress();
    }
  }

  protected onClick(): void {
    if (this.longPressed) {
      this.longPressed = false;
      return;
    }
    this.appTap.emit();
  }

  protected cancelTimer(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private fireLongPress(): void {
    this.cancelTimer();
    this.longPressed = true;
    globalThis.navigator?.vibrate?.(10);
    this.appLongPress.emit();
  }
}
