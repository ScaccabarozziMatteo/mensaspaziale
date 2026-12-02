# Mensa Spaziale

Mensa Spaziale is an installable Angular PWA for browsing the canteen's daily
menu. It downloads the complete four-week menu from Appwrite, keeps a local
snapshot for offline use, and refreshes the snapshot daily.

## What it does

- Shows the menu for the current weekday and lets you browse other weekdays.
- Downloads the menu table as a whole, so all menu days are available without
  another request after the first successful download.
- Refreshes the saved menu at local midnight, when a stale app is reopened, and
  when connectivity returns.
- Shows the saved menu when offline, with a warning and the time it was last
  downloaded. If there is no saved menu yet, connect to the internet and retry.
- Supports PWA installation and service-worker updates.

The menu is supplied as-is by the canteen and is indicative.

## Requirements and setup

Use Node.js within the range in `package.json` (`engines`), then install and
start the development server:

```bash
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200). The development server
does not enable the service worker, so use a production build on HTTPS (or
localhost) to test installation, updates, and offline app-shell behavior.

## Menu data and configuration

Menu rows are read directly from the public-read Appwrite Database table using
the REST API in `src/lib/appwrite.ts`. The browser bundle contains only public
project/database/table IDs; **never add an Appwrite database secret to the
client**. The project configuration in `src/environment/environment.ts` must
stay in sync with `appwrite.config.json`. The Appwrite table must permit public
read access.

The four-week rotation uses week indexes `0`–`3`. In
`src/environment/environment.ts`, set `menuCycle.anchorDate` to a Monday whose
menu week is known and set `menuCycle.anchorWeek` to that database index. The
index then advances every Monday and wraps from `3` to `0`. The date and index
currently checked in are provisional; the app cannot infer the active week from
the rows alone. Update `menuCycle.season` when the canteen changes the seasonal
menu.

On the first successful load, the app stores the complete menu snapshot in
`localStorage`. It remains available offline even after its daily refresh time
has passed; the app attempts an update when possible. Clearing browser/site
storage removes the saved menu. The app also checks for one row per weekday in
the four-week rotation and displays a warning if rows are missing, duplicated,
or malformed.

## Common commands

Run project scripts through npm; the `ng` script uses the repository's SQLite
build cache wrapper.

```bash
npm start                    # Development server
npm run build                # Production build
npm test -- --watch=false    # Single-run Vitest with coverage thresholds
npm run lint                 # ESLint and Angular template/accessibility checks
npm run format               # Format files with Prettier
npm run format:check         # Verify formatting
npm run test:e2e             # Production PWA smoke test (requires Playwright Chromium)
npm run check                # Run lint, formatting, unit tests, and PWA smoke test
```

Test coverage must remain at least 85% for statements, branches, functions, and
lines. `npm test` enforces these thresholds. CI runs `npm run check` on pushes
and pull requests targeting `main`, `appwrite`, and `netlify`.

To run the PWA smoke test locally, install its browser once with
`npx playwright install chromium`. The test builds the production app, downloads
a fixture menu, waits for the service worker to control the page, then reloads
with the browser offline and checks that the saved menu and warning are shown.

## Releases

Releases use Conventional Commits and Semantic Release. Pushing to `main`
publishes stable versions; `appwrite` and `netlify` publish prereleases on their
own channels. The GitHub Actions workflow updates the version and changelog,
creates the tag, and publishes the GitHub release. Do not edit release versions
or generated changelog entries by hand.

For contribution conventions and repository-specific agent instructions, see
[`AGENTS.md`](AGENTS.md).
