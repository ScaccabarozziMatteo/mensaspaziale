import { describe, expect, it } from 'vitest';
import { getDayOfWeek, getItalianDayName, getMenuWeekNumber } from './menu-date';

describe('getDayOfWeek', () => {
  it('maps Monday to 0 and Sunday to 6', () => {
    expect(getDayOfWeek(new Date(2026, 9, 26))).toBe(0);
    expect(getDayOfWeek(new Date(2026, 9, 31))).toBe(5);
    expect(getDayOfWeek(new Date(2026, 9, 25))).toBe(6);
  });

  it('defaults to the current date', () => {
    expect(getDayOfWeek()).toBe(getDayOfWeek(new Date()));
  });
});

describe('getItalianDayName', () => {
  it('returns Italian day names', () => {
    expect(getItalianDayName(new Date(2026, 9, 26))).toBe('Lunedì');
    expect(getItalianDayName(new Date(2026, 9, 25))).toBe('Domenica');
  });

  it('defaults to the current date', () => {
    expect(getItalianDayName()).toBe(getItalianDayName(new Date()));
  });
});

describe('getMenuWeekNumber', () => {
  it('advances through the four-week cycle from a Monday anchor', () => {
    expect(getMenuWeekNumber(new Date(2026, 9, 26))).toBe(0);
    expect(getMenuWeekNumber(new Date(2026, 10, 2))).toBe(1);
    expect(getMenuWeekNumber(new Date(2026, 10, 23))).toBe(0);
  });

  it('wraps backwards for dates before the anchor', () => {
    expect(getMenuWeekNumber(new Date(2026, 9, 19))).toBe(3);
  });
});
