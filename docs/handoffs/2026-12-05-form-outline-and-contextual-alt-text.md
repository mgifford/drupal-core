# Session handover: Form Outline and contextual alternative text

Date: 2026-12-05
Branch: `main`
Working tree: **dirty and uncommitted**. Nothing was committed or pushed.

> **Update 2026-12-07:** Drupal 12.0-dev runtime verification completed on a local DDEV site (PHP 8.5.7, Default Admin, Drupal commit `acdaee16b3f51418513fbc4b24e3391c903c4201`). The recipe applied, node 1 seeded, `/form-outline-demo-article` returned 200, and all three opt-in Drupal browser tests passed. Full Form Outline suite: **22/22 passed**. Three real defects were fixed: recipe needed the root-relative `core/recipes/basic_html_format_editor`; seed needed Drupal 12 `FileExists::Replace`; builder needed numeric render-array keys. The verification script now uses `ddev describe "$PROJECT"` and `ddev exec -p "$PROJECT"`. Drupal 11, PHPUnit/kernel tests and manual AT remain **NOT_RUN**. The local site is installed and contains synthetic demo content; do not assume it is empty.


> **Update 2026-12-06:** Form Outline rechecked after later accessibility-infrastructure changes. Form Outline static + module fixture: **19/19 passed**; builder and recipe checks pass. Added `scripts/form-outline/check-core-compat.php` (**17 static core checks**). Corrected performance evidence: **7 network requests**, **82,916 code bytes**, **561,419 bytes** including local documentation screenshots; browser version **159.0.8154.6**. Drupal installation, PHPUnit/kernel tests and manual AT remain **NOT_RUN**. Attempting Docker still returned “Docker Desktop is unable to start”. A manual `DDEV_PROJECT_NAME=form-outline-demo scripts/form-outline/verify-demo.sh` run on 2026-12-05 reached the recipe step. That exposed a script bug: the URL used the named project but `ddev exec` did not explicitly target it, so it could auto-target `drupal-core`. The script now validates `ddev describe "$PROJECT"` and uses the supported `ddev exec -p "$PROJECT"` form, exiting before changing a site if the named project is absent. If the earlier recipe command is still running, stop it with Ctrl-C and confirm which site received the recipe before rerunning. The goal was later completed after the Drupal 12 runtime verification recorded in the 2026-12-07 update below.

Repository: `mgifford/drupal-core` (Drupal Quality Observatory).

## Task context

This session implemented two independent Observatory experiments:

1. **Form Outline** — an accessible outline for long Drupal content editing
   forms, inspired by Wagtail's page editor minimap. It includes a static
   GitHub Pages demonstration, a core-only Drupal module, a synthetic recipe,
   shared Gherkin and Playwright tests.
2. **Contextual alternative text** — a static prototype showing one reusable
   image with separate decisions for five editorial contexts, shared asset
   metadata, three authoring states, HTML/JSON inspection, a checker, legacy
   policy and optional simulated AI.

The second task was requested after the first. The first was completed to a
static checkpoint; the second is a static prototype. Neither has been verified
on a real Drupal site.

## What changed

### Shared experiment infrastructure

- `.github/workflows/experiments.yml` — new workflow: PHP lint/builder test and
  headless Chromium tests, with opt-in Drupal tests skipped.
- `package.json` and `tests/playwright/package.json` — `test:experiments`.
- `tests/playwright/playwright.experiments.config.ts` — static-server config.
- `tests/playwright/scripts/serve-reports.mjs` — dependency-free server for
  `reports/`.
- `reports/experiments/index.html` — hub for both experiments.
- `reports/index.html` — links the experiments from the published reports index.

### Form Outline

- `reports/experiments/form-outline/` — static page, CSS, JS, evidence images
  and `measurements.json`.
- `modules/custom/form_outline/` — Drupal module:
  - `FormOutlineBuilder`: marks explicit `details`/`fieldset` sections and
    stable IDs, including details inside vertical tabs.
  - `form_outline.module`: form alter, config gating, drupalSettings.
  - `js/form_outline.js`: outline, current section, errors, focus, vertical
    tab activation, bulk controls, dismissal, preferences, scoped
    `MutationObserver`.
  - `css/form_outline.css`, settings form, config schema, permissions, menu,
    README.
- `fixtures/recipes/form_outline_demo/recipe.yml` — synthetic article content
  type, body/image/tags fields, form and view displays.
- `fixtures/form-outline/street.png` and
  `scripts/form-outline/seed-demo.php` — synthetic demo content.
- `scripts/form-outline/verify-demo.sh` and `validate-recipe.mjs`.
- `docs/experiments/form-outline/` — README, decisions, accessibility plan,
  performance notes, proposal.
- `docs/testing/experiments/form-outline.feature`.
- `tests/playwright/experiments/form-outline.spec.ts` (14 tests),
  `form-outline-module.spec.ts` (5 tests), `form-outline-drupal.spec.ts`
  (2 opt-in tests).
- `tests/php/form-outline-builder-test.php`.
- `tests/playwright/scripts/form-outline-evidence.mjs`.

### Contextual alternative text

- `reports/experiments/contextual-alt-text/` — static page, CSS, JS, three SVG
  assets, eight screenshots and `measurements.json`.
- `tests/playwright/experiments/contextual-alt-text.spec.ts` — 17 tests.
- `docs/testing/experiments/contextual-alt-text.feature`.
- `docs/experiments/contextual-alt-text/` — README, research status,
  accessibility test plan, performance notes, proposal.
- `reports/experiments/contextual-alt-text/README.md`.

## Evidence and commands actually run

### Passed

```bash
cd tests/playwright
npx playwright test \
  --config=playwright.experiments.config.ts
```

Result: **36 passed, 2 skipped** in Chromium. The 2 skipped tests are the
opt-in Drupal-site Form Outline tests.

Breakdown:

- Form Outline static: 14/14.
- Form Outline module fixture: 5/5.
- Contextual alternative text: 17/17.
- Drupal-site Form Outline: 2 skipped (no Drupal installation).

```bash
php tests/php/form-outline-builder-test.php
```

Result: **PASS** — 4 sections, including a nested section and a details element
inside vertical tabs. PHP 8.5.9 CLI.

```bash
php -l modules/custom/form_outline/form_outline.module
php -l modules/custom/form_outline/src/FormOutlineBuilder.php
php -l modules/custom/form_outline/src/Form/FormOutlineSettingsForm.php
php -l scripts/form-outline/seed-demo.php
```

Result: all pass.

```bash
node scripts/form-outline/validate-recipe.mjs
```

Result: **PASS** static consistency check, 10 config actions, 3 custom fields.
This is not a Drupal recipe application.

```bash
node tests/playwright/scripts/form-outline-evidence.mjs
node tests/playwright/scripts/contextual-alt-text-evidence.mjs
```

Result: screenshots and measurements generated with no console errors; axe-core
reported **0** violations in the tested states.

### Not run

- No Drupal installation, recipe application, Drupal cache rebuild, Composer
  install or DDEV command.
- No Drupal-site Playwright test (the 2 tests are skipped).
- No PHPUnit or kernel test for the module.
- No NVDA, VoiceOver, JAWS, Dragon or Voice Control session.
- No real Media Library, media reference field, Paragraphs, Layout Builder or
  Canvas test.
- No commit, push, Pages deployment or CI run.

## Key design decisions

### Form Outline

- Core-only: Field Group, Form Layout and the Paragraphs family do not declare
  Drupal 12 compatibility in their current stable releases. Details are in
  `docs/experiments/form-outline/DECISIONS.md`.
- Sections come from explicit `details`/`fieldset` render elements, not page
  headings.
- Vertical tabs are activated by clicking the matching tab link before opening
  the target.
- The module does not replace Drupal's inline errors; it counts Drupal's own
  invalid/error markers.
- No ARIA tree widget, no single-character shortcuts, no hover-only control.

### Contextual alternative text

- The same street-scene SVG is reused in all five contexts; no duplicate image
  files.
- Shared asset metadata and occurrence metadata are separate; reviewed
  occurrences do not change when the shared default changes.
- `review` is a real state. It does not produce publishable `<img>` markup and
  is never silently converted to `alt=""`.
- Drupal already has per-occurrence alt and explicit decorative controls in
  CKEditor drupalImage/drupalMedia (#3222757 and #3313616, closed fixed). The
  open gap is a per-reference override outside CKEditor (#3023807, active).
- The JSON is conceptual, not a Drupal schema.

## Risks and open questions

1. **`main` is dirty.** All work is untracked or modified. A new session should
   commit it on a branch before doing anything else. Do not rebase or push
   without owner approval.
2. **The Drupal module is unverified.** PHP syntax and the builder test pass,
   but the recipe has never been applied. `createIfNotExists` actions for body,
   image and tags may fail; `dr php:script` is unverified; vertical tab focus
   is tested only against a fixture.
3. **The recipe may create config conflicts.** It creates `node.body`, image
   and tag fields. On a site where those already exist, `createIfNotExists`
   should leave them alone, but the form display/view display may need review.
4. **The new CI workflow has never run.** The PHP job uses
   `shivammathur/setup-php@v2`; the browser job installs Chromium. Check the
   first run before relying on it.
5. **Contextual alternative text has no Drupal backend.** It is a static
   prototype and a conceptual proposal. Do not describe it as implemented.
6. **Manual accessibility is not done.** Automated checks cannot support WCAG
   or ATAG conformance claims.
7. **Shared CSS coupling.** The alt page links the Form Outline stylesheet.
   Changes to that file affect both experiments; the Playwright suite covers
   both but only statically.
8. **Performance claims are narrow.** The measurements are one run, one
   machine, no energy measurement, no human task study.

## Suggested next steps

### First, preserve the work

```bash
git switch -c feat/form-outline-contextual-alt-text
git add .
git commit -m "feat: add form outline and contextual alt text experiments"
```

Do not push until the owner approves. Review the diff first, especially the
new workflow, recipe and module.

### Then validate the Drupal implementation

```bash
DDEV_PROJECT_NAME=form-outline-demo scripts/form-outline/verify-demo.sh
```

Then:

```bash
FORM_OUTLINE_DRUPAL=1 \
DRUPAL_BASE_URL=https://form-outline-demo.ddev.site \
DRUPAL_TEST_USER=admin DRUPAL_TEST_PASS=... \
npm run test:experiments
```

Expected work: fix recipe action failures, confirm vertical tab activation,
confirm error counts after a real failed submit, check AJAX add/remove, and
confirm the form still saves with the outline enabled and disabled.

### Then the manual work

- Run `docs/experiments/form-outline/ACCESSIBILITY-TEST-PLAN.md`.
- Run `docs/experiments/contextual-alt-text/ACCESSIBILITY-TEST-PLAN.md`.
- Record exact browser, screen reader and speech-recognition versions.
- Do not mark any row passed without a session.

### Then the contextual alt text decision

- Decide whether to prototype a real media reference override with Media
  Reference Override or a small module.
- Compare its storage model with the conceptual JSON.
- Test the existing CKEditor drupalImage/drupalMedia decorative toggles rather
  than re-solving them.
- Revisit legacy migration and translation with real data.

## Session state

- No background jobs, servers or DDEV projects were left running by this
  session.
- Playwright used a locally installed Chromium headless shell when the exact
  revision was absent; CI is expected to install the matching revision.
- The static pages are ready to preview with
  `node tests/playwright/scripts/serve-reports.mjs`.
- The published Pages workflow was not run. `reports/experiments/` will publish
  under `/experiments/` on the next deployment.
- No commit or push was made.

## AI assistance and provenance

This work was implemented with AI assistance as part of the Observatory. AI
output is not independent verification. The commands and results above are
reproducible in this checkout; the Drupal installation, CI run and manual
assistive-technology results are not verified.

The requested `drupal-form-outline.html` prototype was not present in the
workspace or the home directory on 2026-12-05. The static Form Outline page was
built from the written specification; this is recorded rather than presenting
it as a supplied artifact.