# Form Outline module

Status: **experimental**, not an official Drupal core feature. This module is
part of the Drupal Quality Observatory's Form Outline experiment.

## What it does

Adds an accessible outline to long content entity editing forms. The outline is
a named navigation landmark containing one link per section that Drupal has
already rendered as a `details` or `fieldset` element.

It does not collect arbitrary headings from the page. Editor toolbars, modal
content, hidden fields and unrelated administrative navigation are ignored.
Sections are marked by `FormOutlineBuilder` with stable data attributes derived
from the form render array.

## Requirements

- Drupal 11 or 12.
- No contributed module dependency.
- Core libraries: `core/drupal`, `core/once`, `core/drupalSettings`,
  `core/drupal.announce`, `core/drupal.displace`.

## Install

Run against an **isolated** DDEV project. Do not apply the demo recipe to the
development checkout's `drupal-core` project.

```bash
ddev exec dr ex:install form_outline
ddev exec dr cr
```

For the synthetic recipe, use the explicit-project verifier; it exits before
changing anything if the named project is absent:

```bash
DDEV_PROJECT_NAME=form-outline-demo scripts/form-outline/verify-demo.sh
```

Configure at `/admin/config/user-interface/form-outline` or with:

```bash
ddev exec dr config:set form_outline.settings entity_types.0 node
ddev exec dr config:set form_outline.settings bundles.0 node:article
ddev exec dr config:set form_outline.settings minimum_sections 3
```

The default configuration enables the outline for `node` and all bundles. The
bundles and form modes lists are empty, which means "all". Leave them empty
until the form has been reviewed.

## Behaviour

- A "Show form outline" / "Hide form outline" control, never hover-only.
- Current section uses `aria-current="location"` plus a visible marker.
- Selecting a section opens collapsed ancestors, activates the matching
  vertical tab, focuses the section summary or legend, and keeps the destination
  visible.
- Validation counts come from Drupal's `[aria-invalid="true"]` and
  `.form-item--error` markers. The module does not replace Drupal's messages.
- Bulk expand and collapse are optional.
- Preferences are stored in `localStorage` per form.
- The outline list is focusable and scrollable by keyboard.
- No single-character shortcuts and no custom tree widget.
- Post-AJAX changes rebuild the outline only when section IDs, labels or
  parents change.

## Accessibility notes

- The existing form remains usable without JavaScript. No outline is shown and
  native details/fieldsets still work.
- Collapsing all sections moves focus out of a section that is about to close.
- Scrolling changes the current-section marker silently; no live region is
  updated on scroll.
- The module does not set `aria-expanded` on details elements; native
  `<details>`/`<summary>` already exposes state.
- The module has no automatic compliance claim. Manual NVDA, VoiceOver and
  speech-recognition testing is required; see
  `docs/experiments/form-outline/ACCESSIBILITY-TEST-PLAN.md`.

## Limitations

- Nested/repeated components need a form that already provides nested
  `details` or `fieldset` elements. Paragraphs and Layout Builder integration
  is not implemented.
- Section-level errors are counted, not represented as a full
  `aria-describedby` relationship between the section heading and each child
  error.
- The module was installed and exercised on Drupal 12.0-dev (PHP 8.5.7,
  Default Admin, local DDEV) on 2026-12-07. Drupal 11, PHPUnit/kernel tests
  and manual assistive-technology testing remain **NOT_RUN**.
- The recipe in `fixtures/recipes/form_outline_demo` is a synthetic
  demonstration, not a production content model.

## Tests

- `tests/playwright/experiments/form-outline-module.spec.ts`: module
  JavaScript against a Drupal-like fixture.
- `tests/playwright/experiments/form-outline-drupal.spec.ts`: opt-in tests
  against a real site; skipped unless `FORM_OUTLINE_DRUPAL=1`.
- `docs/testing/experiments/form-outline.feature`: shared scenarios.
- `scripts/form-outline/check-core-compat.php`: 17 static checks for core APIs, libraries, recipe and upstream-tree cleanliness; not a runtime test.
