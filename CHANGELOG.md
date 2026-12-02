## [1.4.0-appwrite.2](https://github.com/ScaccabarozziMatteo/mensaspaziale/compare/v1.4.0-appwrite.1...v1.4.0-appwrite.2) (2026-12-02)

### Features

* **menu:** validate data and smoke-test offline PWA ([2fc02d1](https://github.com/ScaccabarozziMatteo/mensaspaziale/commit/2fc02d1e23bbce36ba4b80409f1e2f844a5d1e32))

## [1.4.0-appwrite.1](https://github.com/ScaccabarozziMatteo/mensaspaziale/compare/v1.3.1...v1.4.0-appwrite.1) (2026-12-02)

### Features

* **menu:** cache full menu for offline access ([9a227d6](https://github.com/ScaccabarozziMatteo/mensaspaziale/commit/9a227d6384c06174cac1a737883ff6a338414a9c))

### Bug Fixes

* **pwa:** surface install and update prompts sooner ([3f903fb](https://github.com/ScaccabarozziMatteo/mensaspaziale/commit/3f903fbbe252520850c23f6c8f18c07829892c16))
* **release:** use compatible changelog preset ([fbf1f12](https://github.com/ScaccabarozziMatteo/mensaspaziale/commit/fbf1f12a2e17cda0b60fe685ea7488369101b5f5))

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Kept Appwrite as the menu backend while applying the polish work:
  `AppwriteService` still reads the week/day row, and menu dates are now stored
  as local `YYYY-MM-DD`.
- Removed the runtime analytics wrapper and all Google Analytics tags.
- Menu cache keys now include a version and the menu-cycle anchor; cached dates
  use local `YYYY-MM-DD` instead of locale-formatted strings.
- The seasonal header label comes from `menuCycle.season`.
- Split `MenuComponent` into pure date/course helpers, a `MenuCacheService` and a
  `SwipeNavigationDirective`; components now use `OnPush`.
- Added keyboard day navigation, labelled toggle buttons, live loading/error
  regions, hidden decorative emoji, a skip link and reduced-motion support.
- Added ESLint, Prettier scripts and CI lint/format checks; added separate
  maskable PWA icons, manifest metadata and a service-worker update prompt.
- Added a PWA install invitation: Chromium installs through the native prompt,
  iOS sees “Add to Home Screen” instructions, and dismissals last 30 days.
- Self-hosted Roboto through `@fontsource/roboto`, removed the unused Material
  Icons stylesheet and tightened the CSP and bundle budgets.
- The CSP now allows the Appwrite API origin (`https://fra.cloud.appwrite.io`)
  in both `index.html` and `public/_headers`.

### Removed

- Unused 1 MB background video, stale service-worker precache entries, the
  inert “Pokè” menu block, the unused router configuration, the analytics
  wrapper and the Google Fonts dependency.

### Fixed

- The install invite now appears as soon as Chromium fires
  `beforeinstallprompt` (captured before Angular boots) and the service worker
  registers 5 s after the app stabilizes instead of 30 s.
- The update prompt checks for a new deployment at startup and keeps the
  30-minute/visibility polling, so a release is offered without waiting for the
  first interval.

## [1.3.1] - 2026-11-02

### Added

- Winter 2026 menu data.
- Menu-cycle anchor date/week configuration and tests for the four-week rotation.
- Security headers for static hosts via `public/_headers`.
- Unit tests for menu loading, cache handling, analytics, and Appwrite row mapping.

### Changed

- Upgraded to Angular 22.2.
- Menu cache entries now expire at local midnight instead of being reused on later days.
- Expired `menu-*` cache entries are pruned at startup, and malformed or legacy entries are discarded.
- Appwrite authentication is fully disabled, session lifetime is 24 hours, and password/session protections are enabled.
- Appwrite menu tables are public read-only, and the checked-in schema now matches production.
- Appwrite client configuration is read from `src/environment/environment.ts` instead of bundling the full project config.
- Unit tests now run on Angular's Vitest runner; Karma, Jasmine, and related dependencies were removed.
- Removed the unused `firebase` dependency.
- Removed gelato from the menu.

### Fixed

- Prevented stale menu data from being served after the menu changes.
- Corrected Appwrite table database IDs.
- Corrected the production `dist` output path.

### Security

- Added Content-Security-Policy and `Referrer-Policy` meta tags.
- Disabled unused Appwrite authentication methods.
- Added CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy` headers for hosts that support the `_headers` convention.
- `npm audit` now reports 0 vulnerabilities.

## [1.3.0] - 2026-09-29

### Added

- Plate alternatives.
- Shooting stars animation.

### Fixed

- Day navigation.

## [1.2.0] - 2026-08-01

### Added

- Pokè menu support.
- Swipe hint on mobile.

## [1.1.0] - 2026-07-14

### Added

- Analytics tracking.
