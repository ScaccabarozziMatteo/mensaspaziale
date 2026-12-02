import { describe, expect, it } from 'vitest';
import { DailyMenu } from '../app/models/menu.model';
import { buildCourses } from './menu-courses';

describe('buildCourses', () => {
  it('builds the four course cards', () => {
    const courses = buildCourses(
      new DailyMenu(
        'menu-1',
        0,
        0,
        ['Pasta', 'Riso'],
        ['Pollo'],
        'Chef',
        ['Insalata'],
        ['Formaggio'],
        '2026-10-26',
        [false, true, true, false, false],
        [false, false, false, false, false],
        [false, false, false, false, true],
      ),
    );

    expect(courses.map((course) => course.title)).toEqual([
      'Primi',
      'Secondi',
      'Contorni',
      'Dessert',
    ]);
  });

  it('merges variable alternatives into the secondi card', () => {
    const courses = buildCourses(
      new DailyMenu(
        'menu-1',
        0,
        0,
        ['Pasta', 'Riso'],
        ['Pollo'],
        'Chef',
        ['Insalata'],
        ['Formaggio'],
        '2026-10-26',
        [false, true, true, false, false],
        [false, false, false, false, false],
        [false, false, false, false, true],
      ),
    );

    expect(courses[1].dishes).toEqual(['Pollo', 'Formaggio']);
    expect(courses[1].meat_label).toEqual([true, false]);
    expect(courses[1].vegan_label).toEqual([false, true]);
  });

  it('slices contorni labels between secondi and variabili', () => {
    const courses = buildCourses(
      new DailyMenu(
        'menu-1',
        0,
        0,
        ['Pasta', 'Riso'],
        ['Pollo'],
        'Chef',
        ['Insalata'],
        ['Formaggio'],
        '2026-10-26',
        [false, false, false, true, false],
        [false, false, false, false, false],
        [false, false, false, false, false],
      ),
    );

    expect(courses[2].meat_label).toEqual([true]);
  });

  it('tolerates label arrays shorter than the dish arrays', () => {
    const courses = buildCourses(
      new DailyMenu(
        'menu-1',
        0,
        0,
        ['Pasta'],
        ['Pollo'],
        '',
        ['Insalata'],
        [],
        '2026-10-26',
        [],
        [],
        [],
      ),
    );

    expect(courses[0].meat_label).toEqual([]);
    expect(courses[1].fish_label).toEqual([]);
    expect(courses[2].vegan_label).toEqual([]);
  });

  it('provides a fixed dessert card', () => {
    const courses = buildCourses(
      new DailyMenu('menu-1', 0, 0, [], [], '', [], [], '2026-10-26', [], [], []),
    );

    expect(courses[3].dishes.length).toBe(6);
    expect(courses[3].meat_label.every((label) => label === false)).toBe(true);
  });
});
