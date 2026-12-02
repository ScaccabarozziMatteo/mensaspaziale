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

  it('builds one versioned key from the cycle anchor', () => {
    expect(service.menusKey()).toBe(`menus-v3-${menuCycle.anchorDate}`);
  });

  it('writes the whole menu until local midnight and reads it back', () => {
    const expiresAt = service.writeMenus([menu]);

    const stored = JSON.parse(storage.getItem(service.menusKey()) as string) as {
      updatedAt: number;
      expiresAt: number;
      menus: DailyMenu[];
    };
    expect(expiresAt).toBe(new Date(2026, 9, 27, 0).getTime());
    expect(stored.expiresAt).toBe(expiresAt);
    expect(stored.updatedAt).toBe(Date.now());
    expect(stored.menus).toHaveLength(1);

    const snapshot = service.readSnapshot();
    expect(snapshot?.fresh).toBe(true);
    expect(snapshot?.menus[0].id).toBe('menu-1');
    expect(snapshot?.updatedAt).toBe(Date.now());
    expect(snapshot?.expiresAt).toBe(expiresAt);
  });

  it('keeps an expired snapshot readable for offline use', () => {
    storage.setItem(
      service.menusKey(),
      JSON.stringify({ updatedAt: 123, expiresAt: Date.now() - 1, menus: [menu] }),
    );

    const snapshot = service.readSnapshot();

    expect(snapshot?.fresh).toBe(false);
    expect(snapshot?.menus[0].id).toBe('menu-1');
    expect(snapshot?.updatedAt).toBe(123);
  });

  it('treats entries without timestamps as stale', () => {
    storage.setItem(service.menusKey(), JSON.stringify({ menus: [menu] }));

    const snapshot = service.readSnapshot();

    expect(snapshot?.fresh).toBe(false);
    expect(snapshot?.updatedAt).toBe(0);
    expect(snapshot?.expiresAt).toBe(0);
  });

  it('rejects malformed and incomplete snapshots', () => {
    storage.setItem(service.menusKey(), '{bad json');
    expect(service.readSnapshot()).toBeNull();

    storage.setItem(service.menusKey(), JSON.stringify({ menus: 'nope' }));
    expect(service.readSnapshot()).toBeNull();

    storage.setItem(service.menusKey(), JSON.stringify({ menus: [{ primi_piatti: [] }] }));
    expect(service.readSnapshot()).toBeNull();
  });

  it('returns null for a missing snapshot and blocked storage', () => {
    expect(service.readSnapshot()).toBeNull();

    storageAccess.mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(service.readRaw('menus-x')).toBeNull();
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
    expect(() => service.writeMenus([menu])).not.toThrow();
  });

  it('prunes legacy and other-cycle entries but keeps the current snapshot', () => {
    const legacyKey = `menu-v2-${menuCycle.anchorDate}-0-0`;
    const otherCycleKey = 'menus-v3-2020-01-01';
    const entries = new Map<string, string>([
      [legacyKey, '{}'],
      [otherCycleKey, '{}'],
      [service.menusKey(), JSON.stringify({ menus: [menu] })],
      ['swipe-hint-seen', 'true'],
    ]);
    storageAccess.mockReturnValue(memoryStorage(entries));

    service.pruneStaleEntries();

    expect(entries.has(legacyKey)).toBe(false);
    expect(entries.has(otherCycleKey)).toBe(false);
    expect(entries.has(service.menusKey())).toBe(true);
    expect(entries.has('swipe-hint-seen')).toBe(true);
  });

  it('skips pruning without storage or when storage access fails', () => {
    storageAccess.mockReturnValue(null as unknown as Storage);
    expect(() => service.pruneStaleEntries()).not.toThrow();

    const broken = memoryStorage();
    Object.defineProperty(broken, 'length', {
      get() {
        throw new Error('storage blocked');
      },
    });
    storageAccess.mockReturnValue(broken);
    expect(() => service.pruneStaleEntries()).not.toThrow();
  });

  it('does nothing outside the browser', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [MenuCacheService, { provide: PLATFORM_ID, useValue: 'server' }],
    });
    const serverService = TestBed.inject(MenuCacheService);

    serverService.writeMenus([menu]);

    expect(serverService.readSnapshot()).toBeNull();
  });
});
