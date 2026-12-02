import { describe, expect, it } from 'vitest';
import { toIsoDate } from './iso-date';

describe('toIsoDate', () => {
  it('formats a local date as YYYY-MM-DD', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });

  it('pads single-digit months and days', () => {
    expect(toIsoDate(new Date(2026, 8, 9))).toBe('2026-09-09');
  });

  it('defaults to today', () => {
    expect(toIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
