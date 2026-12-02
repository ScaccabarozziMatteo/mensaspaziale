import { DailyMenu } from '../app/models/menu.model';

const MENU_WEEKS = 4;
const MENU_DAYS_PER_WEEK = 5;

export interface MenuDataValidation {
  missingDays: number;
  duplicateDays: number;
  invalidRows: number;
}

/**
 * Checks that each weekday in the four-week rotation has exactly one row.
 * Returns counts instead of throwing so any valid menu rows can still be shown.
 */
export function validateMenuData(menus: readonly DailyMenu[]): MenuDataValidation {
  const foundDays = new Set<string>();
  const duplicateDays = new Set<string>();
  let invalidRows = 0;

  for (const menu of menus) {
    if (
      !Number.isInteger(menu.week) ||
      menu.week < 0 ||
      menu.week >= MENU_WEEKS ||
      !Number.isInteger(menu.day) ||
      menu.day < 0 ||
      menu.day >= MENU_DAYS_PER_WEEK
    ) {
      invalidRows++;
      continue;
    }

    const key = `${menu.week}-${menu.day}`;
    if (foundDays.has(key)) {
      duplicateDays.add(key);
    } else {
      foundDays.add(key);
    }
  }

  let missingDays = 0;
  for (let week = 0; week < MENU_WEEKS; week++) {
    for (let day = 0; day < MENU_DAYS_PER_WEEK; day++) {
      if (!foundDays.has(`${week}-${day}`)) {
        missingDays++;
      }
    }
  }

  return { missingDays, duplicateDays: duplicateDays.size, invalidRows };
}

export function describeMenuDataIssues(validation: MenuDataValidation): string {
  const details: string[] = [];

  if (validation.missingDays > 0) {
    details.push(
      `${validation.missingDays} ${validation.missingDays === 1 ? 'giorno mancante' : 'giorni mancanti'}`,
    );
  }
  if (validation.duplicateDays > 0) {
    details.push(
      `${validation.duplicateDays} ${validation.duplicateDays === 1 ? 'giorno duplicato' : 'giorni duplicati'}`,
    );
  }
  if (validation.invalidRows > 0) {
    details.push(
      `${validation.invalidRows} ${validation.invalidRows === 1 ? 'riga non valida' : 'righe non valide'}`,
    );
  }

  return details.length > 0 ? `Dati del menù incompleti: ${details.join(', ')}.` : '';
}
