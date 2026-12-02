import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { DailyMenu } from '../app/models/menu.model';
import { menuCycle } from '../environment/environment';

/** Bump the version when the cached payload shape changes. */
const MENU_CACHE_PREFIX = 'menus-v3-';

/** A cached copy of the whole four-week menu. */
export interface MenuSnapshot {
  menus: DailyMenu[];
  /** When the snapshot was downloaded (epoch ms). */
  updatedAt: number;
  /** Local midnight after which a fresh download is due (epoch ms). */
  expiresAt: number;
  /** Whether the snapshot is still valid for today. */
  fresh: boolean;
}

interface MenusCacheEntry {
  updatedAt: number;
  expiresAt: number;
  menus: DailyMenu[];
}

function isValidMenu(value: unknown): value is DailyMenu {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const menu = value as Partial<DailyMenu>;
  return (
    Array.isArray(menu.primi_piatti) &&
    Array.isArray(menu.secondi_piatti) &&
    Array.isArray(menu.contorni) &&
    Array.isArray(menu.alternative_variabili)
  );
}

/**
 * Failure-tolerant wrapper around localStorage for menu data.
 *
 * The whole menu is cached as one snapshot so every day of the four-week cycle
 * is available offline. Storage may be blocked (private mode, quota, policy),
 * so every operation degrades to a cache miss instead of breaking menu loading.
 */
@Injectable({
  providedIn: 'root',
})
export class MenuCacheService {
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * One entry per cycle anchor, so changing the anchor (for example when a new
   * seasonal menu is published) invalidates every old entry.
   */
  menusKey(): string {
    return `${MENU_CACHE_PREFIX}${menuCycle.anchorDate}`;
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
   * Returns the cached snapshot even after its daily expiry, so the menu stays
   * readable offline. `fresh` tells callers whether a download is still due.
   */
  readSnapshot(): MenuSnapshot | null {
    const raw = this.readRaw(this.menusKey());
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<MenusCacheEntry>;
      if (!Array.isArray(parsed.menus) || !parsed.menus.every(isValidMenu)) {
        return null;
      }

      const updatedAt = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0;
      const expiresAt = typeof parsed.expiresAt === 'number' ? parsed.expiresAt : 0;

      return {
        menus: parsed.menus,
        updatedAt,
        expiresAt,
        fresh: expiresAt > Date.now(),
      };
    } catch {
      return null;
    }
  }

  /** Stores the whole menu and returns the timestamp of the next refresh. */
  writeMenus(menus: DailyMenu[]): number {
    const expiresAt = this.endOfDay();
    this.writeRaw(
      this.menusKey(),
      JSON.stringify({ updatedAt: Date.now(), expiresAt, menus } satisfies MenusCacheEntry),
    );
    return expiresAt;
  }

  /** Drops legacy per-day entries and snapshots from other menu cycles. */
  pruneStaleEntries(): void {
    const storage = this.storage();
    if (!storage) {
      return;
    }

    const currentKey = this.menusKey();
    const staleKeys: string[] = [];

    try {
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (key?.startsWith('menu') && key !== currentKey) {
          staleKeys.push(key);
        }
      }

      for (const key of staleKeys) {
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
