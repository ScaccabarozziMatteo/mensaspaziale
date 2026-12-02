import { describe, expect, it, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SwipeNavigationDirective } from './swipe-navigation.directive';

function pointerEvent(type: string, init: MouseEventInit): PointerEvent {
  return new MouseEvent(type, init) as unknown as PointerEvent;
}

@Component({
  selector: 'app-swipe-host',
  template: `
    <div appSwipeNavigation (swipeLeft)="left = left + 1" (swipeRight)="right = right + 1"></div>
  `,
  imports: [SwipeNavigationDirective],
})
class SwipeHostComponent {
  left = 0;
  right = 0;
}

describe('SwipeNavigationDirective', () => {
  let fixture: ComponentFixture<SwipeHostComponent>;
  let host: SwipeHostComponent;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SwipeHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(SwipeHostComponent);
    host = fixture.componentInstance;
    element = fixture.nativeElement.querySelector('div');
    fixture.detectChanges();
  });

  function swipe(fromX: number, toX: number, fromY = 100, toY = 100): void {
    element.dispatchEvent(pointerEvent('pointerdown', { clientX: fromX, clientY: fromY }));
    element.dispatchEvent(pointerEvent('pointerup', { clientX: toX, clientY: toY }));
  }

  it('emits swipeLeft for a leftward drag', () => {
    swipe(150, 80);

    expect(host.left).toBe(1);
    expect(host.right).toBe(0);
  });

  it('emits swipeRight for a rightward drag', () => {
    swipe(80, 150);

    expect(host.left).toBe(0);
    expect(host.right).toBe(1);
  });

  it('ignores short and mostly vertical drags', () => {
    swipe(150, 120);
    swipe(150, 80, 100, 200);

    expect(host.left).toBe(0);
    expect(host.right).toBe(0);
  });

  it('ignores a pointerup without a preceding pointerdown', () => {
    element.dispatchEvent(pointerEvent('pointerup', { clientX: 0, clientY: 0 }));

    expect(host.left).toBe(0);
    expect(host.right).toBe(0);
  });

  it('stops tracking when a gesture is cancelled', () => {
    element.dispatchEvent(pointerEvent('pointerdown', { clientX: 150, clientY: 100 }));
    element.dispatchEvent(new Event('pointercancel'));
    element.dispatchEvent(pointerEvent('pointerup', { clientX: 20, clientY: 100 }));

    expect(host.left).toBe(0);
    expect(host.right).toBe(0);
  });
});
