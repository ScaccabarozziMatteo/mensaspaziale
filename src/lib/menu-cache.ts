import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { DailyMenu } from '../app/models/menu.model';
import { menuCycle } from '../environment/environment';
import { toIsoDate } from './iso-date';

/** Bump the version when the cached payload shape changes. */
const MENU_CACHE_PREFIX = 'menu-v2-';

interface MenuCacheEntry {
  expiresAt: number;
  menu: DailyMenu;
}

/**
 * Failure-tolerant wrapper around localStorage for menu data.
 *
 * Storage may be blocked (private mode, quota, policy), so every operation
 * degrades to a cache miss instead of breaking menu loading.
 */
@Injectable({
  providedIn: 'root',
})
export class MenuCacheService {
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * Keys include the cycle anchor, so changing the anchor (for example when a
   * new seasonal menu is published) invalidates every old entry.
   */
  menuKey(week: number, day: number): string {
    return `${MENU_CACHE_PREFIX}${menuCycle.anchorDate}-${week}-${day}`;
  }

  readRaw(key: string): string | null {
    try {
      return this.storage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  writeRaw(key: string, value: string): void {
    try {
      this.storage()?.setItem(key, value);
    } catch {
      // A failed write must not hide a loaded menu.
    }
  }

  remove(key: string): void {
    try {
      this.storage()?.removeItem(key);
    } catch {
      // Storage may be disabled; the stale entry simply stays put.
    }
  }

  /**
   * Returns the cached menu only while it is still valid, otherwise null.
   * Current entries carry an end-of-day expiry. Legacy entries without an
   * expiry are accepted only on the day they were written.
   */
  readMenu(key: string): DailyMenu | null {
    const raw = this.readRaw(key);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<MenuCacheEntry> & Partial<DailyMenu>;
      const entry = parsed.menu ?? parsed;
      const validMenu =
        Array.isArray(entry.primi_piatti) &&
        Array.isArray(entry.secondi_piatti) &&
        Array.isArray(entry.contorni) &&
        Array.isArray(entry.alternative_variabili);

      if (!validMenu) {
        return null;
      }

      if (typeof parsed.expiresAt === 'number') {
        return parsed.expiresAt > Date.now() ? (entry as DailyMenu) : null;
      }

      return entry.date === toIsoDate() ? (entry as DailyMenu) : null;
    } catch {
      return null;
    }
  }

  writeMenu(key: string, menu: DailyMenu): void {
    this.writeRaw(key, JSON.stringify({ expiresAt: this.endOfDay(), menu }));
  }

  /** Drops every menu entry whose end-of-day expiry has passed. */
  pruneExpiredMenus(): void {
    const storage = this.storage();
    if (!storage) {
      return;
    }

    const expiredKeys: string[] = [];
    try {
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key?.startsWith('menu-')) {
          continue;
        }

        const raw = storage.getItem(key);
        if (!raw) {
          continue;
        }

        try {
          const entry = JSON.parse(raw) as Partial<MenuCacheEntry>;
          if (typeof entry.expiresAt !== 'number' || entry.expiresAt <= Date.now()) {
            expiredKeys.push(key);
          }
        } catch {
          expiredKeys.push(key);
        }
      }

      for (const key of expiredKeys) {
        storage.removeItem(key);
      }
    } catch {
      // Storage may be blocked; menu loading still works without pruning.
    }
  }

  private storage(): Storage | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  /** Local midnight that follows the current instant. */
  private endOfDay(): number {
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    return midnight.getTime();
  }
}
