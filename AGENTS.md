# AGENTS.md

Angular 22 PWA that shows the daily canteen menu for "Mensa Spaziale".

## Requirements

- **Test coverage must stay >= 85%** for statements, branches, functions and lines.
  `npm test` enforces these thresholds; raise coverage with tests instead of
  lowering the limits in `angular.json`.

## Commands

- `npm start` — dev server (`ng serve` through `scripts/ng-with-sqlite-cache.mjs`)
- `npm run build` — production build (default configuration)
- `npm test -- --watch=false` — single-run Vitest (coverage is on; thresholds are 85%)
- `npm test` — watch mode
- `npm run lint` — ESLint (TypeScript + Angular templates/accessibility)
- `npm run format` / `npm run format:check` — Prettier write / verify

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

| Type                                                        | Release impact |
| ----------------------------------------------------------- | -------------- |
| `feat`                                                      | minor          |
| `fix`, `perf`, `revert`                                     | patch          |
| `feat!`, `fix!`, or a `BREAKING CHANGE:` footer             | major          |
| `chore`, `docs`, `style`, `refactor`, `test`, `build`, `ci` | none           |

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

- `src/app/menu/` — main screen (`MenuComponent`), `SwipeNavigationDirective`,
  its template/CSS/spec, and the `menu-elements/` child components.
- `src/app/models/menu.model.ts` — `DailyMenu` row model.
- `src/app/service/` — `StarsDirective` (decorative stars) and the Appwrite
  service spec.
- `src/lib/appwrite.ts` — reads the whole menu table with a small `fetch`
  wrapper (no Appwrite web SDK in the bundle).
- `src/lib/menu-cache.ts` — failure-tolerant whole-menu snapshot cache; one
  download per day, stale snapshots stay readable offline.
- `src/lib/menu-courses.ts` — pure `DailyMenu` → course-card mapping.
- `src/lib/menu-date.ts` — day names and four-week cycle index helpers.
- `src/lib/iso-date.ts` — local `YYYY-MM-DD` helper used by menu/cache dates.
- `src/lib/pwa-install.ts` — install-prompt state (Chromium/iOS, 30-day dismissal).
- `src/lib/install-prompt-capture.ts` — captures `beforeinstallprompt` before
  Angular bootstraps so the install invite is never missed.
- `src/app/pwa-install-prompt/` — dismissible install banner shown by `App`.
- `src/environment/environment.ts` — 4-week menu cycle anchor, season label and
  Appwrite client configuration.
- `appwrite.config.json` — Appwrite project/table configuration (not bundled).
- `public/` — static assets and `_headers` (CSP and security headers).

## Conventions

- Standalone components + Angular signals (`signal`, `computed`); no NgModules.
- Use `ChangeDetectionStrategy.OnPush` on components and rely on signals.
- Prettier: 100 columns, single quotes, HTML parsed with the `angular` parser.
  Run `npm run format` before committing; CI runs `format:check` and `lint`.
- TypeScript is strict; keep `strictTemplates` happy and avoid `any` in app code.
- UI copy and menu field names are Italian (`primi_piatti`, `secondi_piatti`, ...).
- The complete four-week menu is cached in one `localStorage` snapshot and
  refreshed after local midnight; stale snapshots remain available offline.
  Keys include a cache version and cycle anchor. Keep storage failure-tolerant
  and store dates as local `YYYY-MM-DD` (`src/lib/iso-date.ts`), never locale
  strings.
- Menu data comes from the Appwrite Database via `src/lib/appwrite.ts`; the
  browser uses the public project/database/table IDs and never receives a
  database secret. Keep `appwriteConfig` in sync with `appwrite.config.json`.
- `MenuCacheService` saves the whole Appwrite table so any weekday in the cycle
  is available offline; the service worker does not cache API responses.
- Keep accessibility intact: buttons carry labels, loading/error regions are live
  regions, and decorative emoji are hidden from assistive tech.
- Respect `prefers-reduced-motion` when adding animations.
- There is **no analytics**. Do not add tracking scripts, `gtag`, or Google
  Analytics domains.
- Fonts are self-hosted (`@fontsource/roboto`). If you add an external origin,
  update the CSP in both `src/index.html` and `public/_headers`.
- Tests live next to their source as `*.spec.ts` and use Vitest + Angular TestBed.
  Coverage runs by default; HTML templates are excluded (`angular.json`).
