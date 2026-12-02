import { DailyMenu } from '../app/models/menu.model';

export type CourseId = 'primi' | 'secondi' | 'contorni' | 'dessert';

export interface CourseSection {
  id: CourseId;
  title: string;
  icon: string;
  dishes: string[];
  meat_label: boolean[];
  fish_label: boolean[];
  vegan_label: boolean[];
}

const DESSERT_DISHES = [
  'Frutta di stagione',
  'Frutta secca',
  'Polpa di frutta',
  'Snack dolce',
  'Yogurt',
  'Budino vaniglia o cioccolato',
];

const DESSERT_LABELS = Array<boolean>(DESSERT_DISHES.length).fill(false);

/**
 * The flat label arrays are ordered [primi, secondi, contorni, variabili], so
 * the merged "Secondi" card draws from two non-contiguous ranges: the secondi
 * slice and the trailing variabili slice.
 */
function labelsForSecondi(
  labels: boolean[],
  primi: number,
  secondi: number,
  contorni: number,
): boolean[] {
  return [...labels.slice(primi, primi + secondi), ...labels.slice(primi + secondi + contorni)];
}

export function buildCourses(menu: DailyMenu): CourseSection[] {
  const primi = menu.primi_piatti.length;
  const secondi = menu.secondi_piatti.length;
  const contorni = menu.contorni.length;

  return [
    {
      id: 'primi',
      title: 'Primi',
      icon: '🍝',
      dishes: menu.primi_piatti,
      meat_label: menu.meat_label.slice(0, primi),
      fish_label: menu.fish_label.slice(0, primi),
      vegan_label: menu.vegan_label.slice(0, primi),
    },
    {
      id: 'secondi',
      title: 'Secondi',
      icon: '🍖',
      dishes: [...menu.secondi_piatti, ...menu.alternative_variabili],
      meat_label: labelsForSecondi(menu.meat_label, primi, secondi, contorni),
      fish_label: labelsForSecondi(menu.fish_label, primi, secondi, contorni),
      vegan_label: labelsForSecondi(menu.vegan_label, primi, secondi, contorni),
    },
    {
      id: 'contorni',
      title: 'Contorni',
      icon: '🥗',
      dishes: menu.contorni,
      meat_label: menu.meat_label.slice(primi + secondi, primi + secondi + contorni),
      fish_label: menu.fish_label.slice(primi + secondi, primi + secondi + contorni),
      vegan_label: menu.vegan_label.slice(primi + secondi, primi + secondi + contorni),
    },
    {
      id: 'dessert',
      title: 'Dessert',
      icon: '🍰',
      dishes: [...DESSERT_DISHES],
      meat_label: [...DESSERT_LABELS],
      fish_label: [...DESSERT_LABELS],
      vegan_label: [...DESSERT_LABELS],
    },
  ];
}
