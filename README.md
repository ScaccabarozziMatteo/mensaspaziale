# Mensaspaziale

This project uses [Angular CLI](https://github.com/angular/angular-cli) 22.2.5.

## Four-week menu rotation

The menu rows use week indexes `0` through `3`. The app advances that index every
Monday from `menuCycle.anchorDate` in `src/environment/environment.ts`. Set
`anchorDate` to a Monday whose menu week you know, then set `anchorWeek` to that
week's database index. The checked-in date and index are provisional defaults;
the app cannot determine which menu week is current from the rows alone.

For example, if Monday 2 November is known to use database week `2`, set
`anchorDate` to `2026-11-02` and `anchorWeek` to `2`. The index then cycles
`2, 3, 0, 1` each Monday, including across year boundaries.

The header label (“Menù Invernale”, etc.) comes from `menuCycle.season` in the
same file. Update it together with the menu rows when the season changes.

The Angular CLI requires Node.js `22.22.3+` (within major 22), `24.15.0+`
(within major 24), or `26.0.0+`.

## Data backend (Appwrite)

The menu rows live in an Appwrite Database table. `src/lib/appwrite.ts`
(`AppwriteService`) reads the row for a given week/day with the public client
configuration in `src/environment/environment.ts`; keep those values in sync
with `appwrite.config.json`.

The browser talks to Appwrite directly using the project/database/table IDs, so
the table permissions decide what is publicly readable. There is no server-side
function and no database secret in the bundle.

For local work, the checked-in Appwrite project is used as-is:

```bash
npm start
```

If you point the app at another project, update both `appwriteConfig` and
`appwrite.config.json`.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev) test runner, use the following command:

```bash
ng test
```

For a single non-watching run, use `npm test -- --watch=false`.

## Code quality

```bash
npm run lint          # ESLint: TypeScript and Angular template/accessibility rules
npm run format        # Prettier write
npm run format:check  # Prettier verify (used by CI)
```

## Install invitation

`PwaInstallService` (`src/lib/pwa-install.ts`) captures the Chromium
`beforeinstallprompt` event and renders a dismissible banner through
`PwaInstallPromptComponent`. On iOS, where that event never fires, the banner
shows the manual “Share → Add to Home Screen” steps instead. Dismissals are
stored in `localStorage` for 30 days, and the banner stays hidden when the app is
already running in standalone mode.

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
