import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { AppwriteService } from '../../lib/appwrite';
import { MenuCacheService } from '../../lib/menu-cache';
import { DailyMenu } from '../models/menu.model';
import { MenuComponent } from './menu.component';

function makeMenu(id: string, week: number, day: number): DailyMenu {
  return new DailyMenu(
    id,
    week,
    day,
    ['Pasta'],
    ['Pollo'],
    'Chef',
    ['Insalata'],
    ['Formaggio'],
    '2026-10-26',
    [],
    [],
    [],
  );
}

function snapshot(menus: DailyMenu[], fresh = true, updatedAt = Date.now()) {
  return {
    menus,
    updatedAt,
    expiresAt: fresh ? Date.now() + 60_000 : Date.now() - 1,
    fresh,
  };
}

function setOnline(value: boolean): void {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
}

function setVisibility(value: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
}

async function flushPromises(): Promise<void> {
  for (let index = 0; index < 6; index++) {
    await Promise.resolve();
  }
}

describe('MenuComponent', () => {
  let component: MenuComponent;
  let fixture: ComponentFixture<MenuComponent>;
  let appwrite: { getAllMenus: ReturnType<typeof vi.fn> };
  let cache: {
    readSnapshot: ReturnType<typeof vi.fn>;
    writeMenus: ReturnType<typeof vi.fn>;
    readRaw: ReturnType<typeof vi.fn>;
    writeRaw: ReturnType<typeof vi.fn>;
    pruneStaleEntries: ReturnType<typeof vi.fn>;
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

    appwrite = { getAllMenus: vi.fn().mockResolvedValue([menu]) };
    cache = {
      readSnapshot: vi.fn().mockReturnValue(null),
      writeMenus: vi.fn().mockReturnValue(new Date(2026, 9, 27, 0).getTime()),
      readRaw: vi.fn().mockReturnValue(null),
      writeRaw: vi.fn(),
      pruneStaleEntries: vi.fn(),
    };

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
    delete (navigator as unknown as { onLine?: unknown }).onLine;
    delete (document as unknown as { visibilityState?: unknown }).visibilityState;
  });

  it('initializes the weekday, downloads the whole menu and hides the loader', async () => {
    component.ngOnInit();
    await flushPromises();

    expect(component.italianDayName()).toBe('Lunedì');
    expect(component.dayOfWeekNumber()).toBe(0);
    expect(cache.pruneStaleEntries).toHaveBeenCalled();
    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);
    expect(cache.writeMenus).toHaveBeenCalledWith([menu]);
    expect(component.menu()?.id).toBe('menu-1');
    expect(component.loading()).toBe(false);
  });

  it('does not warn when the full four-week weekday schedule is present', async () => {
    const menus = Array.from({ length: 20 }, (_, index) =>
      makeMenu(`menu-${index}`, Math.floor(index / 5), index % 5),
    );
    appwrite.getAllMenus.mockResolvedValue(menus);

    await component.loadMenu();
    fixture.detectChanges();

    expect(component.menuDataWarning()).toBe('');
    expect(fixture.nativeElement.querySelector('.menu-data-warning')).toBeNull();
  });

  it('warns visibly when the downloaded schedule is incomplete', async () => {
    await component.loadMenu();
    fixture.detectChanges();

    expect(component.menuDataWarning()).toContain('19 giorni mancanti');
    expect(fixture.nativeElement.querySelector('.menu-data-warning')).not.toBeNull();
  });

  it('shows the weekend state without requesting a menu', () => {
    component.dayOffset.set(5);
    component.ngOnInit();

    expect(component.weekend()).toBe(true);
    expect(appwrite.getAllMenus).not.toHaveBeenCalled();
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

  it('uses a fresh cached snapshot without requesting the network', async () => {
    cache.readSnapshot.mockReturnValue(snapshot([menu]));

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(component.loading()).toBe(false);
    expect(component.offline()).toBe(false);
    expect(appwrite.getAllMenus).not.toHaveBeenCalled();
    expect(cache.writeMenus).not.toHaveBeenCalled();
  });

  it('shows a stale snapshot immediately and refreshes it in the background', async () => {
    cache.readSnapshot.mockReturnValue(snapshot([menu], false));

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);
    expect(cache.writeMenus).toHaveBeenCalledWith([menu]);
  });

  it('shows the saved menu with an offline warning when the device is offline', async () => {
    setOnline(false);
    cache.readSnapshot.mockReturnValue(snapshot([menu], false));

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(component.offline()).toBe(true);
    expect(component.error()).toBe(false);
    expect(appwrite.getAllMenus).not.toHaveBeenCalled();
  });

  it('shows an offline error when there is no saved menu', async () => {
    setOnline(false);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.error()).toBe(true);
    expect(component.offline()).toBe(true);
    expect(component.loading()).toBe(false);
    expect(appwrite.getAllMenus).not.toHaveBeenCalled();
  });

  it('keeps the saved menu when a refresh fails', async () => {
    cache.readSnapshot.mockReturnValue(snapshot([menu], false));
    appwrite.getAllMenus.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(component.offline()).toBe(true);
    expect(component.error()).toBe(false);
    expect(component.loading()).toBe(false);
  });

  it('falls back to the snapshot when the server returns no rows', async () => {
    cache.readSnapshot.mockReturnValue(snapshot([menu], false));
    appwrite.getAllMenus.mockResolvedValue([]);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.menu()?.id).toBe('menu-1');
    expect(component.offline()).toBe(true);
    expect(component.error()).toBe(false);
  });

  it('shows an error when the menu API rejects without a saved menu', async () => {
    appwrite.getAllMenus.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.error()).toBe(true);
    expect(component.loading()).toBe(false);
  });

  it('shows an error when the requested day is missing from the downloaded menu', async () => {
    appwrite.getAllMenus.mockResolvedValue([makeMenu('other', 1, 0)]);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.error()).toBe(true);
    expect(component.menu()).toBeNull();
  });

  it('shows an error when a fresh snapshot does not contain the requested day', async () => {
    cache.readSnapshot.mockReturnValue(snapshot([makeMenu('other', 1, 0)]));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();

    expect(component.error()).toBe(true);
    expect(appwrite.getAllMenus).not.toHaveBeenCalled();
  });

  it('retries after a failed download', async () => {
    appwrite.getAllMenus.mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();
    expect(component.error()).toBe(true);

    component.retryLoadMenu();
    await flushPromises();

    expect(component.error()).toBe(false);
    expect(component.menu()?.id).toBe('menu-1');
  });

  it('does not retry a failed background refresh on every day change', async () => {
    cache.readSnapshot.mockReturnValue(snapshot([menu], false));
    appwrite.getAllMenus.mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await component.loadMenu();
    appwrite.getAllMenus.mockClear();

    await component.loadMenu();

    expect(appwrite.getAllMenus).not.toHaveBeenCalled();
  });

  it('navigates to the next day from the downloaded menu without another request', async () => {
    const tuesday = makeMenu('menu-2', 0, 1);
    appwrite.getAllMenus.mockResolvedValue([menu, tuesday]);

    await component.loadMenu();
    component.nextDay();
    vi.advanceTimersByTime(300);
    await flushPromises();

    expect(component.dayOffset()).toBe(1);
    expect(component.menu()?.id).toBe('menu-2');
    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);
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

  it('retries a refresh when the device comes back online', async () => {
    setOnline(false);
    cache.readSnapshot.mockReturnValue(snapshot([menu], false));

    await component.loadMenu();
    expect(component.offline()).toBe(true);

    setOnline(true);
    window.dispatchEvent(new Event('online'));
    await flushPromises();

    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);
    expect(component.offline()).toBe(false);
  });

  it('marks the menu offline when the connection drops', () => {
    window.dispatchEvent(new Event('offline'));

    expect(component.offline()).toBe(true);
  });

  it('refreshes a stale snapshot when the tab becomes visible again', async () => {
    await component.loadMenu();
    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date(2026, 9, 27, 9));
    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();

    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(2);
  });

  it('refreshes automatically at local midnight while the app remains open', async () => {
    await component.loadMenu();
    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(new Date(2026, 9, 27, 0, 0, 1).getTime() - Date.now());
    await flushPromises();

    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(2);
  });

  it('ignores visibility changes while the tab is hidden', async () => {
    await component.loadMenu();
    vi.setSystemTime(new Date(2026, 9, 27, 9));
    setVisibility('hidden');

    document.dispatchEvent(new Event('visibilitychange'));
    await flushPromises();

    expect(appwrite.getAllMenus).toHaveBeenCalledTimes(1);
  });

  it('formats the last update time for the offline banner', () => {
    expect(component.lastUpdatedLabel()).toBe('');

    component.lastUpdated.set(new Date(2026, 9, 26, 12).getTime());

    expect(component.lastUpdatedLabel()).toContain('26/10/2026');
  });

  it('renders the offline warning and the last update time', () => {
    component.menu.set(menu);
    component.offline.set(true);
    component.lastUpdated.set(new Date(2026, 9, 26, 12).getTime());
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector('.offline-banner') as HTMLElement;
    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain('Sei offline');
    expect(banner.textContent).toContain('26/10/2026');
  });

  it('explains that nothing is saved when offline without a menu', () => {
    component.error.set(true);
    component.offline.set(true);
    component.loading.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      "Sei offline e non c'è ancora un menù salvato",
    );
  });

  it('asks to check the connection when online without a menu', () => {
    component.error.set(true);
    component.loading.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Controlla la connessione a internet e prova a ricaricare la pagina',
    );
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
    expect(cache.pruneStaleEntries).not.toHaveBeenCalled();
    expect(cache.readRaw).not.toHaveBeenCalled();
  });
});
