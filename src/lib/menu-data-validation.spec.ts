import { describe, expect, it } from 'vitest';
import { DailyMenu } from '../app/models/menu.model';
import { describeMenuDataIssues, validateMenuData } from './menu-data-validation';

function menu(week: number, day: number): DailyMenu {
  return new DailyMenu(`menu-${week}-${day}`, week, day, [], [], '', [], [], '', [], [], []);
}

describe('menu data validation', () => {
  it('accepts one valid row for every weekday in the four-week rotation', () => {
    const menus = Array.from({ length: 20 }, (_, index) => menu(Math.floor(index / 5), index % 5));

    expect(validateMenuData(menus)).toEqual({
      missingDays: 0,
      duplicateDays: 0,
      invalidRows: 0,
    });
    expect(describeMenuDataIssues(validateMenuData(menus))).toBe('');
  });

  it('counts missing, duplicate, and out-of-range rows without throwing', () => {
    const menus = [menu(0, 0), menu(0, 1), menu(0, 1), menu(4, 0)];
    const validation = validateMenuData(menus);

    expect(validation).toEqual({
      missingDays: 18,
      duplicateDays: 1,
      invalidRows: 1,
    });
    expect(describeMenuDataIssues(validation)).toBe(
      'Dati del menù incompleti: 18 giorni mancanti, 1 giorno duplicato, 1 riga non valida.',
    );
  });

  it('counts a missing menu row as missing without misclassifying it as invalid', () => {
    const validation = validateMenuData([menu(0, 0)]);

    expect(validation).toEqual({
      missingDays: 19,
      duplicateDays: 0,
      invalidRows: 0,
    });
    expect(describeMenuDataIssues(validation)).toBe(
      'Dati del menù incompleti: 19 giorni mancanti.',
    );
  });

  it('reports repeated duplicate day keys once', () => {
    const validation = validateMenuData([menu(0, 0), menu(0, 0), menu(0, 0)]);

    expect(validation.duplicateDays).toBe(1);
  });
});
