# Proposal: a form-aware outline for long Drupal editing forms

Status: **draft for discussion**, 2026-12-05. This is an independent
Observatory experiment, not a Drupal core proposal accepted by the Drupal
community.

## Problem

Long node and entity editing forms hide context. Authors scroll between
sections, lose their place after AJAX rebuilds, and discover validation errors
only when they reach a collapsed section. Keyboard and screen reader users pay
a higher cost because every move is deliberate.

Wagtail's page editor minimap shows that a compact table of contents for the
form can help. It links to sections, marks the visible section and reports
validation errors by section. Its issue history also shows the traps: a
hover-only toggle, vague control names, a scrollable region keyboard users
cannot enter, and error markers that do not reach the invalid field.

## What Drupal already provides

- `details`, `fieldset` and `vertical_tabs` render elements.
- Form API `#group`, `#access`, `#title` and `#attributes`.
- Inline form errors and element-level `aria-invalid`.
- AJAX form rebuilding and `Drupal.behaviors`/`once()`.
- `Drupal.announce` and `Drupal.displace`.

Drupal does **not** provide a section-level outline, a section-to-error count,
or a standard way for a form to declare "this is a navigable section".

## Proposal for discussion

1. **Opt-in section metadata.** Let a render array declare
   `#form_outline => TRUE` (or a small metadata array) on a `details` or
   `fieldset`. The default remains off; existing forms do not change.
2. **Server-side stable IDs.** Derive an ID from the section's render-array
   parents, not its label. Keep the ID stable across AJAX rebuilds.
3. **Outline generated from metadata.** A small behavior renders a named
   navigation landmark with nested links, `aria-current="location"`, and
   optional error counts from Drupal's own invalid markers.
4. **Focus management.** Selecting a link opens collapsed ancestors, activates
   the correct vertical tab, focuses the section summary or legend, and keeps
   the destination visible. It must not leave focus inside a closed section.
5. **Preferences.** Remember show/hide and bulk expand/collapse locally; do not
   require a network request.
6. **No new ARIA tree widget.** Native links, buttons and details/summary are
   sufficient. A tree widget adds keyboard complexity without demonstrated
   benefit.
7. **No replacement of inline errors.** The outline is an additional discovery
   aid. Drupal's messages remain the authoritative error text.

The experiment implements this as a core-only module at
`modules/custom/form_outline` plus a synthetic recipe. It does not modify
Drupal core.

## Where it should live

Options for the community to decide:

- a core Form API enhancement and an administrative-theme component;
- a contributed module that integrates with Field Group and Form Layout;
- an administrative-theme feature for Default Admin, with the module as an
  optional integration layer.

The experiment deliberately does not choose. A core-only module is the
smallest artefact that can be reviewed and tested.

## Integration questions

- Should Field Group or Form Layout be able to declare the section metadata
  once Drupal 12-compatible releases exist?
- Should the outline use `#group` / vertical-tab membership, or only explicit
  opt-in metadata?
- How should Paragraphs, Layout Builder and Canvas expose nested, repeated
  sections without coupling the outline to one component system?
- How should section-level error association work when Drupal's errors are on
  child elements and a section has no single control?
- Should the outline be available on front-end forms, or only administrative
  content forms?

## Evidence needed before a core change

- A real Drupal 12 installation and a browser run of the recipe. **Done on
  2026-12-07 on a local DDEV site; Drupal 11 remains open.**
- Keyboard and screen reader sessions with NVDA and VoiceOver.
- A task study comparing the same form with and without the outline.
- Tests for AJAX add/remove/reorder, vertical tabs, validation errors and
  multi-value fields.
- A decision on whether the feature belongs in core or contrib.
- A review of the JavaScript and CSS against Drupal's coding standards and
  performance budget.

## What this proposal does not claim

It does not claim WCAG 2.2 conformance. It does not claim that the outline
reduces energy use. It does not claim that every long form needs an outline;
the minimum-section setting exists so simple forms keep their current
appearance.
