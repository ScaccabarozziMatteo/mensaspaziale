import type { Config } from '@netlify/functions';
import { getDatabase } from '@netlify/database';

interface MenuRow {
  id: string;
  week: number;
  day: number;
  primi_piatti: string[] | null;
  secondi_piatti: string[] | null;
  piatto_dello_chef: string | null;
  contorni: string[] | null;
  alternative_variabili: string[] | null;
  meat_label: boolean[] | null;
  fish_label: boolean[] | null;
  vegan_label: boolean[] | null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300'
    }
  });
}

function parseIndex(value: string | null, max: number): number | null {
  if (value === null || value.trim() === '') {
    return null;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= max ? parsed : null;
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const url = new URL(req.url);
  const week = parseIndex(url.searchParams.get('week'), 3);
  const day = parseIndex(url.searchParams.get('day'), 4);

  if (week === null || day === null) {
    return json({ error: 'Query parameters week (0-3) and day (0-4) are required' }, 400);
  }

  try {
    const db = getDatabase();
    const rows = await db.sql<MenuRow>`
      SELECT id, week, day, primi_piatti, secondi_piatti, piatto_dello_chef,
             contorni, alternative_variabili, meat_label, fish_label, vegan_label
      FROM menus
      WHERE week = ${week} AND day = ${day}
      LIMIT 2
    `;

    if (rows.length > 1) {
      console.error(`Multiple menu rows found for week ${week}, day ${day}`);
      return json({ error: 'Multiple menu rows found' }, 500);
    }

    const row = rows[0];
    if (!row) {
      return json({ error: 'Menu not found' }, 404);
    }

    return json({
      id: row.id,
      week: row.week,
      day: row.day,
      primi_piatti: row.primi_piatti ?? [],
      secondi_piatti: row.secondi_piatti ?? [],
      piatto_dello_chef: row.piatto_dello_chef ?? '',
      contorni: row.contorni ?? [],
      alternative_variabili: row.alternative_variabili ?? [],
      meat_label: row.meat_label ?? [],
      fish_label: row.fish_label ?? [],
      vegan_label: row.vegan_label ?? []
    });
  } catch (error) {
    console.error('Failed to load menu from Netlify Database', error);
    return json({ error: 'Failed to load menu' }, 500);
  }
};

export const config: Config = {
  path: '/api/menu'
};
