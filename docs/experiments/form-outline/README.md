# Form Outline experiment

Status: **experimental, not an official Drupal feature**.

This experiment tests an accessible form outline for long Drupal content
editing forms. It is inspired by Wagtail's page editor minimap, but it is not a
port of Wagtail's React implementation. It reuses the architectural idea: a
named navigation landmark with one link per form section, current-section
state and validation error counts.

## What is delivered

| Deliverable | Path | Status on 2026-12-07 |
| --- | --- | --- |
| Static GitHub Pages demonstration | [`reports/experiments/form-outline/`](../../../reports/experiments/form-outline/index.html) | **VERIFIED** in headless Chromium |
| Shared behaviour scenarios | [`docs/testing/experiments/form-outline.feature`](../../testing/experiments/form-outline.feature) | Written; static tests use the same names |
| Playwright static tests | [`tests/playwright/experiments/form-outline.spec.ts`](../../../tests/playwright/experiments/form-outline.spec.ts) | **14 of 14 passed** |
| Playwright module fixture tests | [`tests/playwright/experiments/form-outline-module.spec.ts`](../../../tests/playwright/experiments/form-outline-module.spec.ts) | **5 of 5 passed** |
| PHP builder test | [`tests/php/form-outline-builder-test.php`](../../../tests/php/form-outline-builder-test.php) | **1 of 1 passed** with a local PHP 8.5 CLI |
| Static core compatibility check | [`scripts/form-outline/check-core-compat.php`](../../../scripts/form-outline/check-core-compat.php) | **17 checks passed** against the checked-out core; not a Drupal runtime test |
| Drupal module | [`modules/custom/form_outline/`](../../../modules/custom/form_outline/README.md) | **VERIFIED on Drupal 12.0-dev** (local DDEV, PHP 8.5.7, Default Admin); Drupal 11 and PHPUnit **NOT_RUN** |
| Demonstration recipe | [`fixtures/recipes/form_outline_demo/recipe.yml`](../../../fixtures/recipes/form_outline_demo/recipe.yml) | **VERIFIED**: applied; node 1 seeded; `/form-outline-demo-article` returned 200 |
| Drupal-site Playwright tests | [`tests/playwright/experiments/form-outline-drupal.spec.ts`](../../../tests/playwright/experiments/form-outline-drupal.spec.ts) | **3 of 3 passed** against the local Drupal 12.0-dev site |
| Manual assistive-technology tests | [ACCESSIBILITY-TEST-PLAN.md](ACCESSIBILITY-TEST-PLAN.md) | **NOT_RUN** |
| Drupal runtime evidence | [`evidence/drupal-runtime.json`](../../../reports/experiments/form-outline/evidence/drupal-runtime.json) | **VERIFIED** Drupal 12.0-dev record; Drupal 11 and manual AT **NOT_RUN** |
| Performance and sustainability measurements | [PERFORMANCE.md](PERFORMANCE.md) | Static measurements only; human task metrics **NOT_RUN** |
| Dependency and design decision record | [DECISIONS.md](DECISIONS.md) | Core-only decision recorded |
| Community proposal | [PROPOSAL.md](PROPOSAL.md) | Draft for discussion |

The requested `drupal-form-outline.html` prototype was not present in the
workspace or the home directory when this work started on 2026-12-05. The
static page was built from the written specification. This is recorded rather
than presenting the page as a supplied artifact.

## What the static demonstration does

The page is a synthetic Drupal-like article edit form with title, body, media,
nested content components, taxonomy, menu settings, URL alias, revision
information and publishing options.

It provides:

- a visible `Form outline` navigation landmark;
- native anchor links with stable section IDs;
- current-section state (`aria-current="location"`) with a non-colour marker;
- validation error counts by section, with text in the link name;
- opening collapsed ancestor sections before focus moves;
- bulk expand and collapse;
- a dismissible outline with a labelled show/hide control;
- light, dark and system appearance;
- left-to-right and right-to-left direction;
- local preferences with `localStorage`;
- no network requests beyond its own HTML, CSS, JavaScript and local evidence screenshots.

The form content and behaviour are identical when the outline is hidden. The
show/hide control is the comparison mode.

## What the Drupal module does

`form_outline` adds an outline to configured content entity forms. It:

- marks only `details` and `fieldset` elements that the Form API already
  contains; it never collects arbitrary page headings;
- gives each section a stable ID derived from its render-array parents;
- activates the matching vertical tab before opening a target inside one;
- opens collapsed ancestors, moves focus to the section summary or legend, and
  scrolls the destination into view;
- counts Drupal form items marked with `aria-invalid` or
  `form-item--error` and puts the count in the outline link text;
- updates after AJAX-like DOM changes with a scoped `MutationObserver`;
- supports bulk expand/collapse and a per-form stored preference;
- leaves the form's submission, validation and access behaviour untouched;
- loads no JavaScript when the module is disabled or the form has fewer than
  the configured minimum number of sections.

The module does not replace Drupal's inline form errors. It does not globally
restyle or override details, fieldsets or vertical tabs.

## What Drupal already provides

The implementation uses core Form API primitives:

- `details` and `fieldset` render elements;
- vertical tabs, including the menu links that activate a tab;
- inline form errors and element-level `aria-invalid`;
- `Drupal.behaviors` and `once()`;
- `Drupal.announce`;
- `Drupal.displace` for the admin toolbar offset;
- AJAX form rebuilding.

No contributed module is required. The Phase 1 decision record explains why
Field Group, Form Layout, Paragraphs and the Paragraphs family were not
adopted for this first experiment.

## Reproduce the static checks

From the repository root, with the repository's Playwright installation:

```bash
node tests/playwright/scripts/serve-reports.mjs
```

In another terminal:

```bash
cd tests/playwright
npx playwright test \
  --config=playwright.experiments.config.ts
```

Or, after `npm --prefix tests/playwright ci`:

```bash
npm run test:experiments
```

The local configuration uses an already-installed Chromium headless shell when
the exact Playwright revision is absent. CI installs the matching browser.

Regenerate the screenshots and measurements:

```bash
node tests/playwright/scripts/form-outline-evidence.mjs
```

## Reproduce the Drupal demonstration

The recipe is in `fixtures/recipes/form_outline_demo`; the module is in
`modules/custom/form_outline`. The module must be present before applying the
recipe. Use a disposable DDEV site, never a production database or an
Observatory assessment installation.

```bash
DDEV_PROJECT_NAME=form-outline-demo scripts/form-outline/verify-demo.sh
```

The script applies the recipe, seeds synthetic content with
`scripts/form-outline/seed-demo.php`, rebuilds caches and checks the
demonstration route. It was executed on 2026-12-07 against a local DDEV
project (`drupal-core`, Drupal 12.0-dev, PHP 8.5.7, Default Admin) whose
database was empty before install. The recipe applied, node 1 was seeded, and
the route returned 200. See [DECISIONS.md](DECISIONS.md) for the remaining
unverified items (Drupal 11, PHPUnit/kernel, manual AT).

To run the opt-in Drupal Playwright tests:

```bash
FORM_OUTLINE_DRUPAL=1 \
DRUPAL_BASE_URL=https://form-outline-demo.ddev.site \
DRUPAL_TEST_USER=admin DRUPAL_TEST_PASS=... \
npm run test:experiments
```

## Related earlier work

- Wagtail 4.1 release notes: page editor minimap
  <https://docs.wagtail.org/en/v4.1.6/releases/4.1.html>
- Wagtail accessibility guide: mini-map
  <https://guide.wagtail.org/en/concepts/accessibility-features/#mini-map>
- Wagtail Minimap component
  <https://github.com/wagtail/wagtail/tree/main/client/src/components/Minimap>
- Wagtail issue history used for this design:
  <https://github.com/wagtail/wagtail/issues/8673>,
  <https://github.com/wagtail/wagtail/issues/10055>,
  <https://github.com/wagtail/wagtail/issues/9666>,
  <https://github.com/wagtail/wagtail/issues/12175>,
  <https://github.com/wagtail/wagtail/issues/12128>,
  <https://github.com/wagtail/wagtail/issues/10395>,
  <https://github.com/wagtail/wagtail/issues/13220>,
  <https://github.com/wagtail/wagtail/issues/14649>

## Story mapping

The shared scenarios map to existing Observatory user stories rather than a
separate catalogue:

| Scenario group | User stories |
| --- | --- |
| Keyboard-only form navigation | 2.1 Create Node - Keyboard Navigation |
| Error discovery and correction | 2.2 Create Node - Form Validation Errors |
| Image alternative text and errors | 2.4 Add Featured Image - File Upload with Alt Text; 5.1 Upload Image - Alt Text Required |
| Focus visibility | 3.9 Form Field Focus - Focus Indicator Visible |
| Skip and landmark navigation | 4.4 Skip Navigation Link - Functional; 4.8 Active Page Indicator - Current Location Clear |
| Revision awareness | 2.10 Edit Published Content - Change History Awareness |

The generated `USER-STORY-COVERAGE-MATRIX.md` is not edited by hand. These
scenarios are additional evidence for the mapped stories and are not counted
in that historical matrix.

## AI assistance

This experiment was implemented with AI assistance as part of the Observatory.
The AI output is not independent verification. The static browser tests, Drupal 12 installation, recipe and three Drupal
browser tests are reproducible in this checkout. Drupal 11, PHPUnit/kernel
tests and all manual assistive-technology claims remain unverified until a
person runs them.
