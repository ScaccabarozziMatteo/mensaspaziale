import { Directive, output } from '@angular/core';

/** Horizontal distance (px) required before a gesture counts as a swipe. */
const MIN_SWIPE_DISTANCE = 60;

/**
 * Emits `swipeLeft` / `swipeRight` for horizontal pointer gestures and ignores
 * vertical scrolling, short drags and cancelled gestures.
 */
@Directive({
  selector: '[appSwipeNavigation]',
  host: {
    '(pointerdown)': 'onPointerDown($event)',
    '(pointerup)': 'onPointerUp($event)',
    '(pointercancel)': 'onPointerCancel()',
  },
})
export class SwipeNavigationDirective {
  readonly swipeLeft = output<void>();
  readonly swipeRight = output<void>();

  private startX = 0;
  private startY = 0;
  private tracking = false;

  onPointerDown(event: PointerEvent): void {
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.tracking = true;
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.tracking) {
      return;
    }
    this.tracking = false;

    const deltaX = event.clientX - this.startX;
    const deltaY = event.clientY - this.startY;

    if (Math.abs(deltaY) > Math.abs(deltaX)) {
      return;
    }
    if (Math.abs(deltaX) < MIN_SWIPE_DISTANCE) {
      return;
    }

    if (deltaX < 0) {
      this.swipeLeft.emit();
    } else {
      this.swipeRight.emit();
    }
  }

  onPointerCancel(): void {
    this.tracking = false;
  }
}
