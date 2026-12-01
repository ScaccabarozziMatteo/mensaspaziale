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

The Angular CLI requires Node.js `22.22.3+` (within major 22), `24.15.0+`
(within major 24), or `26.0.0+`.

## Data backend (Netlify Database)

The menu is served by `netlify/functions/menu.ts` at `/api/menu?week=0&day=0`.
The function reads the `menus` table (one row per week/day) using
`@netlify/database`; its migration lives in `netlify/database/migrations/`.

Netlify applies migrations automatically on deploy and provisions the database
(copy the `@netlify/database` package requirement — it is already installed).
For local work:

```bash
npx netlify link                    # link this checkout to the Netlify site
npx netlify database migrations apply
npx netlify dev                     # Angular + functions on http://localhost:8888
```

`npx netlify dev` proxies the Angular dev server and exposes the function at
`/api/menu`. Running only `npm start` serves the UI but leaves the menu request
unavailable. Insert menu rows with `npx netlify database connect`, or import the
checked-in winter 2026 data directly:

```bash
npx netlify database connect --query "$(cat netlify/database/import-menus.sql)"
```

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

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
