import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { MenuApiService } from '../../lib/menu-api';
import { DailyMenu } from '../models/menu.model';
import { MenuComponent } from './menu.component';

function pointerEvent(type: string, init: MouseEventInit): PointerEvent {
  return new MouseEvent(type, init) as unknown as PointerEvent;
}

describe('MenuComponent', () => {
  let component: MenuComponent;
  let fixture: ComponentFixture<MenuComponent>;
  let menuApi: { getMenu: ReturnType<typeof vi.fn> };
  let storage: {
    getItem: ReturnType<typeof vi.fn>;
    setItem: ReturnType<typeof vi.fn>;
    removeItem: ReturnType<typeof vi.fn>;
  };
  let storageAccess: MockInstance;

  const menu = new DailyMenu(
    'menu-1', 0, 0,
    ['Pasta', 'Riso'], ['Pollo'], 'Chef', ['Insalata'], ['Formaggio'],
    new Date(2026, 9, 26).toLocaleDateString(),
    [false, true, true, false, false],
    [false, false, false, false, false],
    [false, false, false, false, true]
  );

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 26, 12));
    menuApi = { getMenu: vi.fn() };
    storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
    storage.getItem.mockReturnValue(null);
    menuApi.getMenu.mockResolvedValue(menu);

    await TestBed.configureTestingModule({
      imports: [MenuComponent],
      providers: [
        { provide: MenuApiService, useValue: menuApi },
        { provide: PLATFORM_ID, useValue: 'browser' }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MenuComponent);
    component = fixture.componentInstance;
    storageAccess = vi.spyOn(component as any, 'storage')
      .mockReturnValue(storage as unknown as Storage);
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
    expect(menuApi.getMenu).toHaveBeenCalledWith(0, 0);
    expect(component.menu()?.id).toBe('menu-1');
    expect(component.loading()).toBe(false);
  });

  it('shows the weekend state without requesting a menu', () => {
    component.displayDate.set(new Date(2026, 9, 31, 12));
    component.dayOffset.set(5);
    component.ngOnInit();

    expect(component.weekend()).toBe(true);
    expect(menuApi.getMenu).not.toHaveBeenCalled();
  });

  it('uses a Monday anchor for the four-week cycle, including dates before the anchor', () => {
    component.displayDate.set(new Date(2026, 9, 26));
    expect(component.getMenuWeekNumber()).toBe(0);

    component.displayDate.set(new Date(2026, 9, 19));
    expect(component.getMenuWeekNumber()).toBe(3);

    component.displayDate.set(new Date(2026, 10, 23));
    expect(component.getMenuWeekNumber()).toBe(0);
  });

  it('maps dates to Monday-first day indexes and Italian names', () => {
    expect(component.getDayOfWeek(new Date(2026, 9, 26))).toBe(0);
    expect(component.getDayOfWeek(new Date(2026, 9, 31))).toBe(5);
    expect(component.getItalianDayName(new Date(2026, 9, 26))).toBe('Lunedì');
    expect(component.getItalianDayName(new Date(2026, 9, 25))).toBe('Domenica');
  });

  it('builds course cards and merges variable alternatives into secondi', async () => {
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);
    await component.loadMenu();

    const courses = component.coursesCreator();
    expect(courses.map(course => course.title)).toEqual(['Primi', 'Secondi', 'Contorni', 'Dessert']);
    expect(courses[1].dishes).toEqual(['Pollo', 'Formaggio']);
    expect(courses[1].meat_label).toEqual([true, false]);
    expect(courses[1].vegan_label).toEqual([false, true]);
    expect(courses[3].dishes.length).toBe(6);
  });

  it('uses a fresh cache entry without requesting the network', async () => {
    storage.getItem.mockReturnValue(JSON.stringify(menu));
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(menuApi.getMenu).not.toHaveBeenCalled();
  });

  it('keeps a menu cached until the end of the day', async () => {
    storage.getItem.mockReturnValue(JSON.stringify({
      expiresAt: new Date(2026, 9, 27, 0, 0, 0, 0).getTime(),
      menu
    }));
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(menuApi.getMenu).not.toHaveBeenCalled();
  });

  it('refreshes the menu once the cached entry has expired', async () => {
    storage.getItem.mockReturnValue(JSON.stringify({
      expiresAt: new Date(2026, 9, 25, 23, 59, 59).getTime(),
      menu
    }));
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(storage.removeItem).toHaveBeenCalledWith('menu-0-0');
    expect(menuApi.getMenu).toHaveBeenCalledWith(0, 0);
    expect(component.menu()?.id).toBe('menu-1');
  });

  it('prunes expired menu entries at startup but keeps unrelated storage', () => {
    const entries = new Map<string, string>([
      ['menu-0-0', JSON.stringify({ expiresAt: Date.now() - 1, menu })],
      ['menu-0-1', JSON.stringify({ expiresAt: Date.now() + 60_000, menu })],
      ['menu-empty', ''],
      ['menu-bad', '{bad json'],
      ['swipe-hint-seen', 'true']
    ]);
    const memoryStorage = {
      get length() {
        return entries.size;
      },
      key: (index: number) => Array.from(entries.keys())[index] ?? null,
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => {
        entries.set(key, value);
      },
      removeItem: (key: string) => {
        entries.delete(key);
      },
      clear: () => entries.clear()
    } as Storage;
    storageAccess.mockReturnValue(memoryStorage);

    component.ngOnInit();

    expect(entries.has('menu-0-0')).toBe(false);
    expect(entries.has('menu-bad')).toBe(false);
    expect(entries.has('menu-0-1')).toBe(true);
    expect(entries.has('menu-empty')).toBe(true);
    expect(entries.has('swipe-hint-seen')).toBe(true);
  });

  it('discards malformed or stale cache and fetches a fresh menu', async () => {
    storage.getItem.mockReturnValue('{bad json');
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(storage.removeItem).toHaveBeenCalledWith('menu-0-0');
    expect(menuApi.getMenu).toHaveBeenCalledWith(0, 0);
    expect(component.menu()?.id).toBe('menu-1');
  });

  it('does not fail a loaded menu when browser storage is unavailable', async () => {
    storage.getItem.mockImplementation(() => { throw new Error('storage blocked'); });
    storage.setItem.mockImplementation(() => { throw new Error('storage blocked'); });
    storage.removeItem.mockImplementation(() => { throw new Error('storage blocked'); });
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(component.error()).toBe(false);
  });

  it('shows an error for a missing menu and can retry', async () => {    menuApi.getMenu.mockResolvedValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    component.italianDayName.set('Lunedì');
    await component.loadMenu();
    expect(component.error()).toBe(true);
    expect(component.loading()).toBe(false);

    menuApi.getMenu.mockResolvedValue(menu);
    component.retryLoadMenu();
    await Promise.resolve();
    expect(component.error()).toBe(false);
    expect(component.menu()?.id).toBe('menu-1');
  });

  it('shows an error when the menu API rejects', async () => {
    menuApi.getMenu.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    component.italianDayName.set('Lunedì');

    await component.loadMenu();

    expect(component.error()).toBe(true);
  });

  it('moves forward by button and swipe, but stops before the weekend', () => {
    component.dayOffset.set(0);
    component.dayOfWeekNumber.set(0);
    component.italianDayName.set('Lunedì');
    component.nextDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(1);

    component.dayOffset.set(4);
    component.dayOfWeekNumber.set(4);
    component.italianDayName.set('Venerdì');
    component.nextDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(4);
  });

  it('moves backward by button and blocks moving before Monday', () => {
    component.dayOffset.set(1);
    component.dayOfWeekNumber.set(1);
    component.italianDayName.set('Martedì');
    component.previousDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(0);

    component.dayOfWeekNumber.set(0);
    component.previousDay();
    vi.advanceTimersByTime(300);
    expect(component.dayOffset()).toBe(0);
  });

  it('handles swipe hints and ignores short or vertical gestures', () => {
    component.showSwipeHint.set(true);
    vi.spyOn(component, 'nextDay');
    vi.spyOn(component, 'previousDay');
    component.onPointerDown(pointerEvent('pointerdown', { clientX: 150, clientY: 100 }));
    expect(component.showSwipeHint()).toBe(false);

    component.onPointerUp(pointerEvent('pointerup', { clientX: 180, clientY: 100 }));
    component.onPointerDown(pointerEvent('pointerdown', { clientX: 150, clientY: 100 }));
    component.onPointerUp(pointerEvent('pointerup', { clientX: 80, clientY: 200 }));
    expect(component.nextDay).not.toHaveBeenCalled();
    expect(component.previousDay).not.toHaveBeenCalled();

    component.onPointerDown(pointerEvent('pointerdown', { clientX: 150, clientY: 100 }));
    component.onPointerUp(pointerEvent('pointerup', { clientX: 80, clientY: 101 }));
    expect(component.nextDay).toHaveBeenCalled();
  });

  it('reports weekend state', () => {
    component.dayOfWeekNumber.set(6);
    component.handleWeekend();
    expect(component.weekend()).toBe(true);
  });

  it('discards cache entries that are not complete menus', async () => {
    storage.getItem.mockReturnValue(JSON.stringify({ menu: { primi_piatti: [] } }));
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(storage.removeItem).toHaveBeenCalledWith('menu-0-0');
    expect(menuApi.getMenu).toHaveBeenCalledWith(0, 0);
  });

  it('rejects legacy cache entries written on another day', async () => {
    storage.getItem.mockReturnValue(JSON.stringify({ ...menu, date: '01/01/2020' }));
    component.menuWeekNumber.set(0);
    component.dayOfWeekNumber.set(0);

    await component.loadMenu();

    expect(storage.removeItem).toHaveBeenCalledWith('menu-0-0');
    expect(menuApi.getMenu).toHaveBeenCalledWith(0, 0);
  });

  it('skips cache pruning when storage is unavailable', () => {
    storageAccess.mockReturnValue(null as unknown as Storage);

    component.ngOnInit();

    expect(storageAccess).toHaveBeenCalled();
  });

  it('defaults date helpers to the current date', () => {
    expect(component.getDayOfWeek()).toBe(0);
    expect(component.getItalianDayName()).toBe('Lunedì');
  });

  it('does nothing when dismissing a hint that is not shown', () => {
    component.showSwipeHint.set(false);

    component.dismissSwipeHint();

    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('ignores pointer up without a preceding pointer down', () => {
    vi.spyOn(component, 'nextDay');
    vi.spyOn(component, 'previousDay');

    component.onPointerUp(pointerEvent('pointerup', { clientX: 0, clientY: 0 }));

    expect(component.nextDay).not.toHaveBeenCalled();
    expect(component.previousDay).not.toHaveBeenCalled();
  });

  it('moves backwards on a right swipe', () => {
    component.dayOffset.set(1);
    component.dayOfWeekNumber.set(1);
    component.italianDayName.set('Martedì');

    component.onPointerDown(pointerEvent('pointerdown', { clientX: 100, clientY: 100 }));
    component.onPointerUp(pointerEvent('pointerup', { clientX: 180, clientY: 100 }));
    vi.advanceTimersByTime(300);

    expect(component.dayOffset()).toBe(0);
  });

  it('returns empty secondi labels when no menu is loaded', () => {
    const labels = component as unknown as {
      labelsForSecondi(): unknown[];
      fishLabelsForSecondi(): unknown[];
      veganLabelsForSecondi(): unknown[];
    };

    expect(labels.labelsForSecondi()).toEqual([]);
    expect(labels.fishLabelsForSecondi()).toEqual([]);
    expect(labels.veganLabelsForSecondi()).toEqual([]);
  });

  it('runs without browser APIs on the server', () => {
    (component as unknown as { platformId: string }).platformId = 'server';
    component.dayOffset.set(5);

    component.ngOnInit();

    expect(component.weekend()).toBe(true);
    storageAccess.mockRestore();
    expect((component as unknown as { storage(): Storage | null }).storage()).toBeNull();
  });
});
