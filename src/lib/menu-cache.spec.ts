import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DailyMenu } from '../app/models/menu.model';
import { menuCycle } from '../environment/environment';
import { MenuCacheService } from './menu-cache';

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
  [false, true],
  [false, false],
  [false, true],
);

function memoryStorage(entries = new Map<string, string>()): Storage {
  return {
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
    clear: () => entries.clear(),
  } as Storage;
}

describe('MenuCacheService', () => {
  let service: MenuCacheService;
  let storage: Storage;
  let storageAccess: MockInstance;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 26, 12));

    TestBed.configureTestingModule({
      providers: [MenuCacheService, { provide: PLATFORM_ID, useValue: 'browser' }],
    });
    service = TestBed.inject(MenuCacheService);

    storage = memoryStorage();
    storageAccess = vi
      .spyOn(service as unknown as { storage(): Storage | null }, 'storage')
      .mockReturnValue(storage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('builds versioned keys from the cycle anchor, week and day', () => {
    expect(service.menuKey(2, 3)).toBe(`menu-v2-${menuCycle.anchorDate}-2-3`);
  });

  it('writes a menu until local midnight and reads it back', () => {
    const key = service.menuKey(0, 0);

    service.writeMenu(key, menu);

    const stored = JSON.parse(storage.getItem(key) as string) as {
      expiresAt: number;
      menu: DailyMenu;
    };
    expect(stored.expiresAt).toBe(new Date(2026, 9, 27, 0).getTime());
    expect(stored.menu.id).toBe('menu-1');
    expect(service.readMenu(key)?.id).toBe('menu-1');
  });

  it('rejects expired cache entries', () => {
    const key = service.menuKey(0, 0);
    storage.setItem(key, JSON.stringify({ expiresAt: Date.now() - 1, menu }));

    expect(service.readMenu(key)).toBeNull();
  });

  it('accepts legacy entries written today using an ISO date', () => {
    const key = service.menuKey(0, 0);
    storage.setItem(key, JSON.stringify(menu));

    expect(service.readMenu(key)?.id).toBe('menu-1');
  });

  it('rejects legacy entries written on another day', () => {
    const key = service.menuKey(0, 0);
    storage.setItem(key, JSON.stringify({ ...menu, date: '2020-01-01' }));

    expect(service.readMenu(key)).toBeNull();
  });

  it('rejects malformed and incomplete entries', () => {
    const key = service.menuKey(0, 0);

    storage.setItem(key, '{bad json');
    expect(service.readMenu(key)).toBeNull();

    storage.setItem(key, JSON.stringify({ menu: { primi_piatti: [] } }));
    expect(service.readMenu(key)).toBeNull();
  });

  it('returns null for missing keys and blocked storage', () => {
    expect(service.readMenu(service.menuKey(1, 1))).toBeNull();

    storageAccess.mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(service.readRaw('menu-x')).toBeNull();
  });

  it('does not throw when writes or removals fail', () => {
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    vi.spyOn(storage, 'removeItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    expect(() => service.writeRaw('key', 'value')).not.toThrow();
    expect(() => service.remove('key')).not.toThrow();
  });

  it('prunes expired, malformed and empty menu entries', () => {
    const entries = new Map<string, string>([
      ['menu-0-0', JSON.stringify({ expiresAt: Date.now() - 1, menu })],
      ['menu-0-1', JSON.stringify({ expiresAt: Date.now() + 60_000, menu })],
      ['menu-empty', ''],
      ['menu-bad', '{bad json'],
      ['swipe-hint-seen', 'true'],
    ]);
    storageAccess.mockReturnValue(memoryStorage(entries));

    service.pruneExpiredMenus();

    expect(entries.has('menu-0-0')).toBe(false);
    expect(entries.has('menu-bad')).toBe(false);
    expect(entries.has('menu-0-1')).toBe(true);
    expect(entries.has('menu-empty')).toBe(true);
    expect(entries.has('swipe-hint-seen')).toBe(true);
  });

  it('skips pruning without storage or when storage access fails', () => {
    storageAccess.mockReturnValue(null as unknown as Storage);
    expect(() => service.pruneExpiredMenus()).not.toThrow();

    const broken = memoryStorage();
    Object.defineProperty(broken, 'length', {
      get() {
        throw new Error('storage blocked');
      },
    });
    storageAccess.mockReturnValue(broken);
    expect(() => service.pruneExpiredMenus()).not.toThrow();
  });

  it('does nothing outside the browser', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [MenuCacheService, { provide: PLATFORM_ID, useValue: 'server' }],
    });
    const serverService = TestBed.inject(MenuCacheService);

    serverService.writeMenu('key', menu);

    expect(serverService.readMenu('key')).toBeNull();
  });
});
