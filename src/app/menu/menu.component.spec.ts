import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { AppwriteService } from '../../lib/appwrite';
import { MenuCacheService } from '../../lib/menu-cache';
import { menuCycle } from '../../environment/environment';
import { DailyMenu } from '../models/menu.model';
import { MenuComponent } from './menu.component';

describe('MenuComponent', () => {
  let component: MenuComponent;
  let fixture: ComponentFixture<MenuComponent>;
  let appwrite: { getMenu: ReturnType<typeof vi.fn> };
  let cache: {
    menuKey: ReturnType<typeof vi.fn>;
    readRaw: ReturnType<typeof vi.fn>;
    writeRaw: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    readMenu: ReturnType<typeof vi.fn>;
    writeMenu: ReturnType<typeof vi.fn>;
    pruneExpiredMenus: ReturnType<typeof vi.fn>;
  };

  const menu = new DailyMenu(
    'menu-1',
    0,
    0,
    ['Pasta', 'Riso'],
    ['Pollo'],
    'Chef',
    ['Insalata'],
    ['Formaggio'],
    '2026-10-26',
    [false, true, true, false, false],
    [false, false, false, false, false],
    [false, false, false, false, true],
  );

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 26, 12));

    appwrite = { getMenu: vi.fn() };
    cache = {
      menuKey: vi.fn(
        (week: number, day: number) => `menu-v2-${menuCycle.anchorDate}-${week}-${day}`,
      ),
      readRaw: vi.fn().mockReturnValue(null),
      writeRaw: vi.fn(),
      remove: vi.fn(),
      readMenu: vi.fn().mockReturnValue(null),
      writeMenu: vi.fn(),
      pruneExpiredMenus: vi.fn(),
    };
    appwrite.getMenu.mockResolvedValue(menu);

    await TestBed.configureTestingModule({
      imports: [MenuComponent],
      providers: [
        { provide: AppwriteService, useValue: appwrite },
        { provide: MenuCacheService, useValue: cache },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MenuComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('initializes the weekday, requests its menu and hides the loader', async () => {
    component.ngOnInit();
    await Promise.resolve();

    expect(component.italianDayName()).toBe('Lunedì');
    expect(component.dayOfWeekNumber()).toBe(0);
    expect(cache.pruneExpiredMenus).toHaveBeenCalled();
    expect(cache.menuKey).toHaveBeenCalledWith(0, 0);
    expect(appwrite.getMenu).toHaveBeenCalledWith(0, 0);
    expect(component.menu()?.id).toBe('menu-1');
    expect(component.loading()).toBe(false);
  });

  it('shows the weekend state without requesting a menu', () => {
    component.dayOffset.set(5);
    component.ngOnInit();

    expect(component.weekend()).toBe(true);
    expect(appwrite.getMenu).not.toHaveBeenCalled();
  });

  it('exposes the configured menu season', () => {
    expect(component.menuSeason).toBe('Invernale');
  });

  it('builds course cards and merges variable alternatives into secondi', async () => {
    await component.loadMenu();

    const courses = component.coursesCreator();
    expect(courses.map((course) => course.title)).toEqual([
      'Primi',
      'Secondi',
      'Contorni',
      'Dessert',
    ]);
    expect(courses[1].dishes).toEqual(['Pollo', 'Formaggio']);
    expect(courses[1].meat_label).toEqual([true, false]);
    expect(courses[1].vegan_label).toEqual([false, true]);
    expect(courses[3].dishes.length).toBe(6);
  });

  it('uses a cached menu without requesting the network', async () => {
    cache.readMenu.mockReturnValue(menu);

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(component.loading()).toBe(false);
    expect(appwrite.getMenu).not.toHaveBeenCalled();
    expect(cache.writeMenu).not.toHaveBeenCalled();
  });

  it('removes a cache miss, fetches the menu and stores it', async () => {
    await component.loadMenu();

    const key = `menu-v2-${menuCycle.anchorDate}-0-0`;
    expect(cache.remove).toHaveBeenCalledWith(key);
    expect(cache.writeMenu).toHaveBeenCalledWith(key, menu);
  });

  it('shows an error for a missing menu and can retry', async () => {
    appwrite.getMenu.mockResolvedValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.error()).toBe(true);
    expect(component.loading()).toBe(false);
    expect(component.coursesCreator()).toEqual([]);

    appwrite.getMenu.mockResolvedValue(menu);
    component.retryLoadMenu();
    await Promise.resolve();

    expect(component.error()).toBe(false);
    expect(component.menu()?.id).toBe('menu-1');
  });

  it('shows an error when the menu API rejects', async () => {
    appwrite.getMenu.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.error()).toBe(true);
  });

  it('moves forward by button, but stops before the weekend', () => {
    component.dayOffset.set(0);
    component.dayOfWeekNumber.set(0);
    component.nextDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(1);

    component.dayOffset.set(4);
    component.dayOfWeekNumber.set(4);
    component.nextDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(4);
  });

  it('moves backward by button and blocks moving before Monday', () => {
    component.dayOffset.set(1);
    component.dayOfWeekNumber.set(1);
    component.previousDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(0);

    component.dayOfWeekNumber.set(0);
    component.previousDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(0);
  });

  it('handles keyboard day navigation and ignores modified keys', () => {
    component.dayOffset.set(0);
    component.dayOfWeekNumber.set(0);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true }));
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(1);

    const prevented = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true });
    prevented.preventDefault();
    window.dispatchEvent(prevented);
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(1);

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(1);
    input.remove();
  });

  it('moves backward with the left arrow key', () => {
    component.dayOffset.set(1);
    component.dayOfWeekNumber.set(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    vi.advanceTimersByTime(300);

    expect(component.dayOffset()).toBe(0);
  });

  it('dismisses the swipe hint once and persists the flag', () => {
    component.showSwipeHint.set(true);

    component.dismissSwipeHint();

    expect(cache.writeRaw).toHaveBeenCalledWith('swipe-hint-seen', 'true');
    expect(component.showSwipeHint()).toBe(false);
  });

  it('does nothing when dismissing a hint that is not shown', () => {
    component.showSwipeHint.set(false);

    component.dismissSwipeHint();

    expect(cache.writeRaw).not.toHaveBeenCalled();
  });

  it('reports weekend state', () => {
    component.dayOfWeekNumber.set(6);
    component.handleWeekend();
    expect(component.weekend()).toBe(true);
  });

  it('runs without browser APIs on the server', () => {
    (component as unknown as { platformId: string }).platformId = 'server';
    component.dayOffset.set(5);

    component.ngOnInit();

    expect(component.weekend()).toBe(true);
    expect(cache.pruneExpiredMenus).not.toHaveBeenCalled();
    expect(cache.readRaw).not.toHaveBeenCalled();
  });
});
