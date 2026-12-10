# Testing and evidence

## Results in this environment (2026-12-05)

| Check | Command | Result |
| --- | --- | --- |
| PHP syntax | `php -l` on every module PHP file | PASS |
| Pure resolver smoke | `php tests/keymap-smoke.php` | PASS — 22 assertions |
| Shared contract | `php tests/keymap-contract.php` | PASS — 13 shared IDs/defaults + catalogue hash |
| Module JS syntax | `node --check js/keyboard-access.js` | PASS |
| Module JS behavior fixture | Playwright `keyboard-access-module.spec.ts` | PASS — 5/5 |
| Static experiment | Playwright `keyboard-shortcuts.spec.ts` | PASS — 16/16 |
| Static axe scan | Included in static suite | PASS — 0 critical/serious at tested states |
| Recipe static consistency | `node scripts/keyboard-access/validate-recipe.mjs` | PASS — 2 actions; not applied |
| Drupal PHPUnit unit/functional | `phpunit` in a Drupal site | **NOT_RUN** |
| DDEV installation, routes, permissions, Twig, cache, uninstall | `ddev` | **INFRASTRUCTURE_ERROR** — DDEV/Docker commands did not respond |
| Manual AT, zoom, forced colors, RTL on real Drupal | manual | **NOT_RUN** |
| GitHub Hotkey comparison | install/test in a Drupal build | **NOT_RUN** (design comparison only) |

`PASS` on the fixture means the real module JavaScript executed against synthetic markup and a `Drupal`/`once` stub. It does **not** prove Drupal rendering, PHP integration, routing, cache behavior or assistive-technology compatibility.

## What the passing checks cover

- `Keymap::normalize()` accepts ordered modifier aliases and rejects character-only, Shift-only, repeated, sequence and Ctrl+Alt input.
- `Keymap::resolve()` handles inherit/custom/disable, global off, site source and duplicate conflicts.
- The shared static/module IDs and defaults match for the 13 shared command IDs.
- The copied external-conflict catalogue is byte-identical to the static catalogue.
- The module panel reveals controls, filters commands, handles Escape/focus, runs safe form navigation actions, protects text entry, shows external warnings, and keeps the palette when all shortcuts are disabled.
- The static experiment covers command palette execution, preferences persistence, conflicts, import/export, recorder, generated documentation, no-JS navigation, 320 px reflow, RTL/dark state and axe.

## Commands used

From the repository root:

```sh
# Ensure Node.js 24+ and PHP 8.5+ are on PATH.
php -l modules/custom/drupal_keyboard_access/src/Keymap.php
php modules/custom/drupal_keyboard_access/tests/keymap-smoke.php
php modules/custom/drupal_keyboard_access/tests/keymap-contract.php
node --check modules/custom/drupal_keyboard_access/js/keyboard-access.js
node scripts/keyboard-access/validate-recipe.mjs
cd tests/playwright
npx playwright test --config=playwright.experiments.config.ts
```

The DDEV attempt on 2026-12-05 hung because Docker Desktop was unavailable; no site was changed. On 2026-12-07 the Docker/DDEV environment was recovered and Form Outline was verified on Drupal 12. The keyboard module itself has **not** been runtime-tested on Drupal yet.

## Required real-Drupal checks

1. **Pinned targets.** Drupal 12 at the exact source revision and a supported Drupal 11 release; record PHP, database, Composer lock digest, theme (Claro/Gin), enabled modules.
2. **Install and uninstall.** Enable module; confirm no schema error, config install, route access, page-top render, uninstall deletes only module user data.
3. **Permissions.** Anonymous, authenticated without permission, user with `use experimental keyboard access`, and administrator. Confirm 403s, absent panel, inaccessible destinations omitted.
4. **Preferences isolation.** Two users, different bindings; reload both; confirm no cross-user leakage through dynamic page cache or reverse proxy. Test global off, restore, site default precedence and changed defaults.
5. **Persistence and upgrades.** Store overrides, change module defaults/site defaults, verify personal overrides survive; remove a command ID and verify unknown IDs are retained/inactive; import/export round-trip.
6. **Forms and AJAX.** CKEditor 5, autocomplete, managed file, media library, paragraphs/field groups if present, validation errors, preview, draft save and unsaved-change warnings. Do not add generic submit shortcuts.
7. **Keyboard and AT.** Tab order, focus return, Escape, first/last element, screen-reader virtual cursor, NVDA/Firefox, JAWS/Edge, VoiceOver/Safari, Dragon/Voice Control, non-US layouts, IME, dead keys, AltGraph and key repeat.
8. **Visual.** 200%/400% zoom, 320 px reflow, text spacing, RTL, forced colors, dark mode, focus not obscured by the panel.
9. **Cache.** Test with dynamic page cache and internal page cache; the current `max-age: 0` is a prototype policy, not proof of correct cacheability.
10. **Translation.** Extract/translate labels and dynamic menu/local-action titles; test a non-English locale and language negotiation.

## PHPUnit

The supplied tests were retained and extended:

- `tests/src/Unit/KeymapTest.php`
- `tests/src/Functional/PreferencesTest.php`

They are **not run here**. Do not report them as passing. In a Drupal site, confirm test discovery and run the relevant test class with the site's PHPUnit configuration. The functional test uses `stark`; verify that theme is installed for the target.

## Open risks

- No DDEV/Drupal runtime evidence; module could fail on route/service/Twig/config-schema details.
- The page-top placement and `max-age: 0` policy have not been load/cache tested.
- Dynamic menu/local-action discovery may expose too many commands or duplicate labels; usability and performance are untested.
- No assistive-technology or real keymap-conflict testing has been performed.
- GitHub Hotkey was not installed or benchmarked.
- The recipe has only static YAML checks; its `createIfNotExists` role and `simpleConfigUpdate` actions are unverified.
