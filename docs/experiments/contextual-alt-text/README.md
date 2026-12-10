# Contextual alternative text experiment

Status: **experimental, not an official Drupal feature**.

This experiment tests how Drupal could support contextual alternative text
for reusable media consistently across authoring surfaces. It is inspired by
Wagtail's alt text work, but it is not a port of Wagtail's implementation. It
is a static prototype plus a conceptual model; it does not add a Drupal module.

## What is delivered

| Deliverable | Path | Status on 2026-12-05 |
| --- | --- | --- |
| Static GitHub Pages demonstration | [`reports/experiments/contextual-alt-text/`](../../../reports/experiments/contextual-alt-text/index.html) | **VERIFIED** in headless Chromium |
| Shared behaviour scenarios | [`docs/testing/experiments/contextual-alt-text.feature`](../../testing/experiments/contextual-alt-text.feature) | Written; tests use the same names |
| Playwright tests | [`tests/playwright/experiments/contextual-alt-text.spec.ts`](../../../tests/playwright/experiments/contextual-alt-text.spec.ts) | **17 of 17 passed** |
| Screenshots and measurements | [`reports/experiments/contextual-alt-text/evidence/`](../../../reports/experiments/contextual-alt-text/evidence/measurements.json) | Generated; one run |
| Research and status review | [RESEARCH.md](RESEARCH.md) | Verified against primary issue status on 2026-12-05 |
| Manual accessibility plan | [ACCESSIBILITY-TEST-PLAN.md](ACCESSIBILITY-TEST-PLAN.md) | **NOT_RUN** |
| Performance and sustainability notes | [PERFORMANCE.md](PERFORMANCE.md) | Static measurements only |
| Community proposal | [PROPOSAL.md](PROPOSAL.md) | Draft for discussion |
| Drupal module, recipe or migration | — | **NOT IMPLEMENTED**. This experiment is a prototype, not a backend. |

## What the prototype demonstrates

- A Media Library with three reusable assets and shared metadata.
- One street-scene asset reused in five contexts: cycling infrastructure,
  urban forestry, pedestrian accessibility, decorative use and a functional
  linked image.
- Three distinct states: **needs review**, **contextual alternative provided**
  and **explicitly decorative**. Each has a visible label, an icon, a state
  value and a description. None relies on colour alone.
- A separate shared default alternative text and occurrence-level contextual
  text. Changing the shared default does not change reviewed occurrences.
- A preview that can use either the shared default or the contextual
  occurrence, so the conventional and proposed behaviours can be compared on
  the same content.
- An HTML and conceptual JSON inspector. An unresolved occurrence produces no
  publishable `<img>` markup; it is not converted to `alt=""`.
- A checker that separates deterministic failures, heuristic warnings,
  explicit decisions and human-review decisions.
- A legacy policy selector (advisory, new images, modified images, publication
  restriction), defaulting to advisory.
- An optional simulated AI suggestion that remains editable and does not mark
  the occurrence reviewed.
- Undo/reset, content language metadata and local preferences.
- A form outline that marks the occurrence needing review and moves focus to
  the decision control.

## Drupal reality check

Drupal's CKEditor integration already provides per-occurrence alternative text
and explicit decorative controls for drupalImage and drupalMedia. Issues
[#3222757](https://www.drupal.org/project/drupal/issues/3222757) and
[#3313616](https://www.drupal.org/project/drupal/issues/3313616) are closed as
fixed. This prototype must not be described as "Drupal lacks contextual
alternative text in CKEditor".

The open gap is a consistent, per-reference model outside CKEditor:
[#3023807 Override media fields from the reference field](https://www.drupal.org/project/drupal/issues/3023807)
is still active. The contributed Media Reference Override and Decorative Image
Widget projects exist, but were not evaluated or installed for Drupal 12 here.

See [RESEARCH.md](RESEARCH.md) for the status table and sources.

## Reproduce the static checks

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

Regenerate the evidence:

```bash
node tests/playwright/scripts/contextual-alt-text-evidence.mjs
```

## Story mapping

| Scenario group | Observatory user stories |
| --- | --- |
| Contextual and decorative image decisions | 2.4 Add Featured Image - File Upload with Alt Text; 5.1 Upload Image - Alt Text Required |
| Error/review discovery and correction | 2.2 Create Node - Form Validation Errors |
| Revision awareness and undo | 2.10 Edit Published Content - Change History Awareness |
| Current-section and landmark navigation | 4.8 Active Page Indicator - Current Location Clear |
| Keyboard-only authoring | 2.1 Create Node - Keyboard Navigation; 3.9 Form Field Focus - Focus Indicator Visible |

These scenarios are supplementary evidence for existing stories. The
generated `USER-STORY-COVERAGE-MATRIX.md` is not edited by hand.

## Known limitations

- No Drupal backend, media entity change, field storage, migration, Views,
  Paragraphs, Layout Builder or Canvas integration.
- The JSON is a conceptual model, not a Drupal schema or migration plan.
- The checker is demonstrative and its heuristics are not calibrated.
- Language selection records a code; it does not provide translation workflows.
- No manual NVDA, VoiceOver or speech-recognition testing.
- The primary asset is a synthetic SVG illustration, so the wording choices
  are illustrative rather than evidence about real photographs.
- The page is a static prototype: save, shared metadata changes and AI
  suggestions are simulated and do not persist.

## Next work

1. Decide whether the occurrence model belongs on the reference field, a usage
   entity or the media entity's revision layer.
2. Prototype one real Drupal media reference field override with the existing
   Media Reference Override module or a small custom module; compare its data
   model with this conceptual JSON.
3. Test with real CKEditor drupalImage and drupalMedia content, including the
   existing decorative toggle, so the proposal does not re-solve solved work.
4. Run the manual accessibility plan with NVDA, VoiceOver and speech
   recognition.
5. Revisit legacy migration with a real database; do not bulk-rewrite history.
6. Evaluate translation and revision/undo behaviour with Drupal's existing
   revision system.

## AI assistance

This experiment was implemented with AI assistance as part of the Observatory.
AI output is not independent verification. The static browser tests and axe
results are reproducible; manual assistive-technology and real Drupal testing
remain unverified.
