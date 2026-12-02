# AGENTS.md

Repository guide for the Mensa Spaziale Angular 22 PWA. The app displays the
canteen's four-week menu, reads it from Appwrite, and keeps a local snapshot for
offline use.

## Requirements

- **Test coverage must stay >= 85%** for statements, branches, functions and lines.
  `npm test` enforces these thresholds; raise coverage with tests instead of
  lowering the limits in `angular.json`.

## Commands

- `npm start` — dev server (`ng serve` through `scripts/ng-with-sqlite-cache.mjs`)
- `npm run build` — production build (default configuration)
- `npm test -- --watch=false` — single-run Vitest (coverage is on; thresholds are 85%)
- `npm test` — watch mode
- `npm run test:e2e` — production PWA smoke test using Playwright Chromium
- `npm run lint` — ESLint (TypeScript + Angular templates/accessibility)
- `npm run format` / `npm run format:check` — Prettier write / verify
- `npm run check` — lint, formatting, unit tests, production build and PWA smoke test

Run project scripts through npm: the `ng` script wraps the CLI with the SQLite
cache. Node must match the range in `package.json` `engines`. Development mode
does not enable the service worker; validate PWA/offline behavior with a
production build served from HTTPS or localhost.

Before handing off code changes, run the relevant tests and checks. For
application changes, `npm run check` runs the full verification suite. Do not
lower coverage thresholds to make tests pass.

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
The workflow needs the repository's `GITHUB_TOKEN` secret. Preview locally with
`GITHUB_TOKEN=... npm run release:dry`.

The release-notes preset is pinned to the compatible
`conventional-changelog-conventionalcommits` v9 line. Do not upgrade it alone to
v10: the configured Semantic Release notes generator uses a v8 changelog writer,
and v10 requires writer v9 or newer. If changing this toolchain, verify release
note generation and a dry run before merging.

## Layout

- `src/app/menu/` — main screen (`MenuComponent`), `SwipeNavigationDirective`,
  its template/CSS/spec, and the `menu-elements/` child components.
- `src/app/models/menu.model.ts` — `DailyMenu` row model.
- `src/app/service/` — `StarsDirective` (decorative stars) and the Appwrite
  service spec.
- `src/lib/appwrite.ts` — reads the whole menu table through Appwrite REST with
  `fetch`; no Appwrite web SDK is shipped in the browser bundle.
- `src/lib/menu-cache.ts` — failure-tolerant cache of the complete menu table,
  keyed by cache version and cycle anchor.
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
  Run `npm run format` for changed source files; CI runs `npm run check` on
  pushes and pull requests targeting `main`, `appwrite`, and `netlify`.
- TypeScript is strict; keep `strictTemplates` happy and avoid `any` in app code.
- UI copy and menu field names are Italian (`primi_piatti`, `secondi_piatti`, ...).
- Fetch and cache the complete menu table, not a single day. A successful
  snapshot is refreshed after local midnight, when a stale app becomes visible,
  or when connectivity returns. Continue showing the previous snapshot if a
  refresh fails; show its last-updated time in the offline warning.
- Validate the downloaded schedule for one row per weekday across the four
  weeks. Keep validation non-blocking: show available menus and surface a
  warning for missing, duplicate, or malformed rows.
- Cache keys include a payload version and the menu-cycle anchor. Keep storage
  failure-tolerant because browser storage may be blocked or full. Store menu
  dates as local `YYYY-MM-DD` (`src/lib/iso-date.ts`), never locale strings.
- Menu data comes from the Appwrite Database via `src/lib/appwrite.ts`; the
  browser uses the public project/database/table IDs and never receives a
  database secret. Keep `appwriteConfig` in sync with `appwrite.config.json`.
- `MenuCacheService` saves the whole Appwrite table so all weekdays in the
  cycle are available offline after the first successful download. The service
  worker caches the app shell/assets, not Appwrite API responses.
- Keep accessibility intact: buttons carry labels, loading/error regions are live
  regions, and decorative emoji are hidden from assistive tech.
- Respect `prefers-reduced-motion` when adding animations.
- There is **no analytics**. Do not add tracking scripts, `gtag`, or Google
  Analytics domains.
- Fonts are self-hosted (`@fontsource/roboto`). If you add an external origin,
  update the CSP in both `src/index.html` and `public/_headers`.
- Tests live next to their source as `*.spec.ts` and use Vitest + Angular TestBed.
  Coverage runs by default; HTML templates are excluded (`angular.json`).
