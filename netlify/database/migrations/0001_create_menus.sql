-- One row per menu week/day. Arrays keep the same shape as the app's DailyMenu model.
CREATE TABLE IF NOT EXISTS menus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week SMALLINT NOT NULL CHECK (week BETWEEN 0 AND 3),
  day SMALLINT NOT NULL CHECK (day BETWEEN 0 AND 4),
  primi_piatti TEXT[] NOT NULL DEFAULT '{}',
  secondi_piatti TEXT[] NOT NULL DEFAULT '{}',
  piatto_dello_chef TEXT NOT NULL DEFAULT '',
  contorni TEXT[] NOT NULL DEFAULT '{}',
  alternative_variabili TEXT[] NOT NULL DEFAULT '{}',
  meat_label BOOLEAN[] NOT NULL DEFAULT '{}',
  fish_label BOOLEAN[] NOT NULL DEFAULT '{}',
  vegan_label BOOLEAN[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (week, day)
);

CREATE INDEX IF NOT EXISTS menus_week_day_idx ON menus (week, day);
