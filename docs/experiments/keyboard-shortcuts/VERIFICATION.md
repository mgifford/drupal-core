# Verification record — keyboard access experiment

Date: 2026-12-05 (Asia/Bangkok). No Drupal core files were modified. No push, issue, comment, documentation submission or pull request was made.

> **Environment update 2026-12-07:** Docker Desktop and DDEV were recovered later, and Form Outline was verified on Drupal 12.0-dev. The keyboard module still has **no** Drupal runtime or PHPUnit result; the `INFRASTRUCTURE_ERROR` rows below are historical, not a pass.

## Static experiment

| Check | Result |
| --- | --- |
| TypeScript/Playwright suite (`keyboard-shortcuts.spec.ts`) | **PASS** — 16/16 |
| Module JS fixture (`keyboard-access-module.spec.ts`) | **PASS** — 5/5 |
| axe critical/serious at tested static states | **PASS** — 0 |
| No-JavaScript conventional navigation | **PASS** — tested |
| 320 px reflow, RTL/dark state | **PASS** — tested |
| Command palette, preferences, conflicts, import/export, tester, docs | **PASS** — tested |
| Visual regression snapshots | NOT_RUN |
| Safari/Firefox/Edge browser runs | NOT_RUN |
| Manual keyboard-only walkthrough by a person | NOT_RUN |
| NVDA/JAWS/VoiceOver/Dragon/Voice Control | NOT_RUN |

Command:

```sh
cd tests/playwright
npx playwright test --config=playwright.experiments.config.ts
```

## Module source checks

| Check | Result |
| --- | --- |
| PHP syntax, all module PHP | **PASS** |
| `php tests/keymap-smoke.php` | **PASS** — 22 resolver assertions |
| `php tests/keymap-contract.php` | **PASS** — 13 shared IDs/defaults + catalogue hash |
| `node --check js/keyboard-access.js` | **PASS** |
| Module JS fixture (actual JS, synthetic Drupal/once) | **PASS** — 5/5 |
| Recipe static check | **PASS** — 2 actions; not applied |
| DDEV list/version | **INFRASTRUCTURE_ERROR** on 2026-12-05; environment later recovered |
| Drupal install, Twig, routes, permissions | **NOT_RUN** |
| PHPUnit unit/functional | **NOT_RUN** |
| Real cache isolation | **NOT_RUN** |
| Translation/locale extraction | **NOT_RUN** |
| Uninstall cleanup in Drupal | **NOT_RUN** |
| GitHub Hotkey benchmark | **NOT_RUN** — design comparison only |

## Defects found and fixed during verification

1. The module outline-toggle action could hide the outline but could not show it again, because it searched only for a *visible* outline. Fixed to find the node before toggling; covered by the JS fixture.
2. Palette actions for outline/collapse/expand/search did not close the modal before moving focus, leaving focus trapped/behind the dialog. Fixed with a `closeForAction()` path; covered by fixture tests.
3. The static engine announced generic success after a handler's more specific status, overwriting “validation errors” with “executed”. Removed the duplicate announcement; static tests pass.
4. Static/module grammar differed (F-keys/symbols/Ctrl+Alt). The static demo was narrowed to the module's letter/digit grammar and its schema/help updated.

## Not evidence of

- WCAG 2.2 conformance;
- ATAG conformance;
- assistive-technology compatibility;
- Drupal 11/12 runtime compatibility;
- production security or cache correctness;
- recipe applicability;
- freedom from external shortcut conflicts.

## Environment limits

DDEV and Docker commands did not return within 30–60 seconds, so no isolated Drupal site was installed. The module's PHPUnit tests were not executed. This is recorded as `INFRASTRUCTURE_ERROR`, not a skip-as-pass. The source remains a development sample.
