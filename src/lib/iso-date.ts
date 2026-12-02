/**
 * Local calendar date as `YYYY-MM-DD`.
 *
 * Cache entries expire at local midnight, so the stored date must use the same
 * local timezone as that expiry. `toISOString()` would shift across midnight
 * for users west of UTC.
 */
export function toIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
