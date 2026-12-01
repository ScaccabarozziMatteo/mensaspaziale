import { Injectable } from '@angular/core';
import { DailyMenu } from '../app/models/menu.model';

interface MenuRow {
  id: string;
  week: number;
  day: number;
  primi_piatti?: string[];
  secondi_piatti?: string[];
  piatto_dello_chef?: string;
  contorni?: string[];
  alternative_variabili?: string[];
  meat_label?: boolean[];
  fish_label?: boolean[];
  vegan_label?: boolean[];
}

@Injectable({
  providedIn: 'root'
})
export class MenuApiService {
  private readonly endpoint = '/api/menu';

  /**
   * @param week Menu week index, 0 to 3
   * @param weekday Day index, 0 is Monday
   * @returns the menu, or null when no row exists for that week/day
   */
  async getMenu(week: number, weekday: number): Promise<DailyMenu | null> {
    const params = new URLSearchParams({
      week: String(week),
      day: String(weekday)
    });

    const response = await fetch(`${this.endpoint}?${params.toString()}`, {
      headers: { accept: 'application/json' }
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Menu request failed with status ${response.status}`);
    }

    const row = (await response.json()) as MenuRow | null;
    if (!row) {
      throw new Error('Menu response was empty');
    }

    return new DailyMenu(
      row.id,
      row.week,
      row.day,
      row.primi_piatti ?? [],
      row.secondi_piatti ?? [],
      row.piatto_dello_chef ?? '',
      row.contorni ?? [],
      row.alternative_variabili ?? [],
      new Date().toLocaleDateString(),
      row.meat_label ?? [],
      row.fish_label ?? [],
      row.vegan_label ?? []
    );
  }
}
