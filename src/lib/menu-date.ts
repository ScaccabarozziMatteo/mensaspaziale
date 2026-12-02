import { menuCycle } from '../environment/environment';

export const ITALIAN_DAY_NAMES = [
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
  'Domenica',
] as const;

/** JavaScript day index shifted so Monday is 0 and Sunday is 6. */
export function getDayOfWeek(date: Date = new Date()): number {
  return (date.getDay() + 6) % 7;
}

export function getItalianDayName(date: Date = new Date()): string {
  return ITALIAN_DAY_NAMES[getDayOfWeek(date)];
}

/**
 * Menu week index (0–3) for a date, advancing every Monday from the configured
 * cycle anchor. Dates before the anchor wrap backwards into the same cycle.
 */
export function getMenuWeekNumber(date: Date): number {
  const anchor = new Date(`${menuCycle.anchorDate}T00:00:00`);
  const anchorUtc = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const dateUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const elapsedWeeks = Math.floor((dateUtc - anchorUtc) / (7 * 86400000));
  return (((menuCycle.anchorWeek + elapsedWeeks) % 4) + 4) % 4;
}
