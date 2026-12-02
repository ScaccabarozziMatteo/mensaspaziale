import { Injectable } from '@angular/core';
import { DailyMenu } from '../app/models/menu.model';
import { appwriteConfig } from '../environment/environment';
import { toIsoDate } from './iso-date';

/** A row as stored in the Appwrite menu table. */
interface MenuRow {
  $id: string;
  week?: number;
  day?: number;
  primi_piatti?: string[];
  secondi_piatti?: string[];
  piatto_dello_chef?: string;
  contorni?: string[];
  alternative_variabili?: string[];
  meat_label?: boolean[];
  fish_label?: boolean[];
  vegan_label?: boolean[];
}

interface RowsResponse {
  rows?: MenuRow[];
}

/** How long a menu request may take before it is aborted. */
const REQUEST_TIMEOUT_MS = 10_000;

/** The whole four-week menu is only a few dozen rows. */
const ROWS_LIMIT = 100;

/**
 * Reads the menu table over Appwrite's REST API.
 *
 * A small `fetch` wrapper replaces the Appwrite web SDK: the app only needs a
 * single public `listRows` call, while the SDK pulled in ~86 kB of numeric
 * helpers plus dead Realtime/MQTT chunks.
 */
@Injectable({
  providedIn: 'root',
})
export class AppwriteService {
  /**
   * Downloads every menu row in one request. The menu repeats every four
   * weeks, so caching the whole table lets day navigation work offline.
   */
  async getAllMenus(): Promise<DailyMenu[]> {
    const url = new URL(
      `${appwriteConfig.endpoint}/tablesdb/${appwriteConfig.databaseId}/tables/${appwriteConfig.menuTableId}/rows`,
    );
    url.searchParams.set('queries[0]', JSON.stringify({ method: 'limit', values: [ROWS_LIMIT] }));
    url.searchParams.set('queries[1]', JSON.stringify({ method: 'orderAsc', attribute: 'week' }));
    url.searchParams.set('queries[2]', JSON.stringify({ method: 'orderAsc', attribute: 'day' }));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        headers: {
          accept: 'application/json',
          'X-Appwrite-Project': appwriteConfig.projectId,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Appwrite request failed with status ${response.status}`);
      }

      const payload = (await response.json()) as RowsResponse;
      return (payload.rows ?? []).map((row) => this.toMenu(row));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private toMenu(row: MenuRow): DailyMenu {
    return new DailyMenu(
      row.$id,
      row.week ?? -1,
      row.day ?? -1,
      row.primi_piatti ?? [],
      row.secondi_piatti ?? [],
      row.piatto_dello_chef ?? '',
      row.contorni ?? [],
      row.alternative_variabili ?? [],
      toIsoDate(),
      row.meat_label ?? [],
      row.fish_label ?? [],
      row.vegan_label ?? [],
    );
  }
}
