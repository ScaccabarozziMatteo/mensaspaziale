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

## Commits and releases

Commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(optional scope): <short description>
```

The commit-msg hook (`.githooks/commit-msg`) runs commitlint, so an invalid
message is rejected locally. `npm install`/`npm ci` points `core.hooksPath` at
`.githooks` through the `prepare` script. To validate the last message manually:

```bash
npm run commitlint -- --edit .git/COMMIT_EDITMSG
```

Use these types:

| Type | Release impact |
| --- | --- |
| `feat` | minor |
| `fix`, `perf`, `revert` | patch |
| `feat!`, `fix!`, or a `BREAKING CHANGE:` footer | major |
| `chore`, `docs`, `style`, `refactor`, `test`, `build`, `ci` | none |

Examples: `feat(menu): add keyboard day navigation`,
`fix(cache): expire entries at local midnight`,
`ci(release): publish prereleases from appwrite`.

[Semantic Release](https://semantic-release.gitbook.io/) runs from
`.github/workflows/release.yml` on every push:

- `main` → stable `x.y.z` releases.
- `appwrite` → `x.y.z-appwrite.n` prereleases.
- `netlify` → `x.y.z-netlify.n` prereleases.

A release updates `CHANGELOG.md`, `package.json` and `package-lock.json`, creates
the git tag and the GitHub release. Do not edit those versions or the changelog
by hand; let the workflow do it. Release commits use `[skip ci]` to avoid loops.
Preview locally with `GITHUB_TOKEN=... npm run release:dry`.

## Layout

- `src/app/menu/` — main screen (`MenuComponent`), its template/CSS/spec, and the
  `menu-elements/` child components.
- `src/app/models/menu.model.ts` — `DailyMenu` row model.
- `src/app/service/` — `StarsDirective` (decorative stars).
- `src/lib/menu-api.ts` — calls `/api/menu` (Netlify Function) and maps rows.
- `netlify/functions/menu.ts` — serverless menu endpoint backed by Netlify Database.
- `netlify/database/migrations/` — Postgres schema applied by Netlify on deploy.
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
