# AGENTS.md

Angular 22 PWA that shows the daily canteen menu for "Mensa Spaziale".

## Requirements

- **Test coverage must stay >= 85%** for statements, branches, functions and lines.
  `npm test` enforces these thresholds; raise coverage with tests instead of
  lowering the limits in `angular.json`.

## Commands

- `npm start` — dev server (`ng serve` through `scripts/ng-with-sqlite-cache.mjs`)
- `npx netlify dev` — full local stack: Angular + Netlify Functions/DB
- `npm run build` — production build (default configuration)
- `npm test -- --watch=false` — single-run Vitest (coverage is on; thresholds are 85%)
- `npm test` — watch mode

Always run scripts through npm: the `ng` script wraps the CLI with the SQLite cache.
Node must match the range in `package.json` `engines`.

## Layout

- `src/app/menu/` — main screen (`MenuComponent`), its template/CSS/spec, and the
  `menu-elements/` child components.
- `src/app/models/menu.model.ts` — `DailyMenu` row model.
- `src/app/service/` — `StarsDirective` (decorative stars).
- `src/lib/menu-api.ts` — calls `/api/menu` (Netlify Function) and maps rows.
- `netlify/functions/menu.ts` — serverless menu endpoint backed by Netlify Database.
- `netlify/database/migrations/` — Postgres schema applied by Netlify on deploy.
- `netlify/database/import-menus.sql` — standalone import of the current menu rows.
- `src/environment/environment.ts` — 4-week menu cycle anchor.
- `public/` — static assets, `_headers` (CSP for Netlify).

## Conventions

- Standalone components + Angular signals (`signal`, `computed`); no NgModules.
- Prettier: 100 columns, single quotes, HTML parsed with the `angular` parser.
- TypeScript is strict; keep `strictTemplates` happy and avoid `any` in app code.
- UI copy and menu field names are Italian (`primi_piatti`, `secondi_piatti`, ...).
- Menus cache in `localStorage` with an end-of-day expiry; keep cache reads
  failure-tolerant (storage may be blocked).
- Menu data comes from Netlify Database via `netlify/functions/menu.ts`; the
  browser only calls `/api/menu` and never receives database credentials.
- There is **no analytics**. Do not add tracking scripts, `gtag`, or Google
  Analytics domains.
- If you add an external origin (fonts, API), update the CSP in both
  `src/index.html` and `public/_headers`.
- Tests live next to their source as `*.spec.ts` and use Vitest + Angular TestBed.
  Coverage runs by default; HTML templates are excluded (`angular.json`).
