# Component laboratory results — date/datetime

Date: 2026-12-06. Local Chromium headless; axe-core 4.11.4; static server. No manual AT. These results are component-specific and not a Drupal/Wagtail result or a conformance claim.

## Test execution

```sh
node scripts/components/validate-registry.mjs
node scripts/components/build-date-picker-page.mjs
node scripts/components/check-upstream.mjs
cd tests/playwright
npx playwright test --config=playwright.observatory.config.ts observatory/component-date-picker.spec.ts
```

Result: **4/4 component tests passed** (GOV.UK task, Duet value/calendar, USWDS calendar, generated comparison page).

Full observatory suite: **15/15 passed** (4 task workflows, 6 display-profile checks, 4 component tests, 1 extra media cancel; counts include the component suite).

## GOV.UK Frontend 6.6.0

- Fidelity: extracted upstream component (official CSS + default date-input template) embedded in a local harness.
- Keyboard entry and impossible-date recovery: PASS in Chromium.
- 320 CSS px reflow: PASS (no horizontal overflow).
- Error focus to day field: PASS.
- axe initial/error: **NO_VIOLATIONS** in the captured run.
- Local modifications: required attributes, local status and a minimal real-date validation layer. Upstream has no client-side validation.
- No manual AT, Firefox/Safari, zoom/forced-colors manual session or mobile observation.

## Duet Date Picker 1.4.0

- Fidelity: packaged library, unmodified assets.
- Web component renders; input accepts `2026-12-15`; calendar opens; arrow + Enter selects; value preserved.
- 320 CSS px reflow: PASS (no horizontal overflow).
- **Known upstream finding:** default-theme calendar month/year/weekday labels are `#afafaf` on `#ffffff` (2.19:1). axe reports `color-contrast` on calendar labels; recorded in evidence and manifest. No local theme override was applied. Upstream repository is archived (last push 2024-03-19).
- No manual AT or non-Chromium result.

## USWDS 3.14.0

- Fidelity: packaged library, unmodified CSS/JS/fonts/icons; the page supplies labels, constraints and a local status layer.
- Input enhancement, MM/DD/YYYY entry, calendar open and keyboard Escape: PASS in Chromium.
- 320 CSS px reflow: PASS.
- **Known critical upstream finding:** USWDS 3.14.0 adds `aria-selected` to calendar day `<button>` elements. `aria-selected` is not allowed on a button; axe reports `aria-allowed-attr` (critical) on 35 day buttons. Recorded; assets were not modified.
- No manual AT or non-Chromium result. USWDS publishes its own test status; this is independent, limited evidence.

## Native HTML and Observatory lab

- Native `date`/`datetime-local`, segmented inputs and dialog calendar: 1 task test + 6 display-profile checks passed in Chromium.
- Date lab evidence includes default, error, calendar, forced-colors and narrow screenshots/measurements.
- Closed calendar dialog yields an `aria-valid-attr-value` incomplete because `aria-controls` references a hidden dialog; recorded, not a clean pass.
- Native picker UI/AT cannot be observed by this harness.

## Drupal and Wagtail

- Drupal Form API datetime and Wagtail jQuery widget: **BLOCKED_ENVIRONMENT**; no Drupal/Wagtail install in this session.
- Drupal target theme: **Default Admin** (primary); Claro/Gin differences are a separate variable.
- Do not infer Drupal/Wagtail behavior from GOV.UK/Duet fixtures.

## Change detection

`node scripts/components/check-upstream.mjs` reported GOV.UK 6.6.0 and Duet 1.4.0 as current at check time. Candidate updates are written to `reports/components/date-picker/upstream-candidates.json`; no automatic replacement.

## Evidence

- `reports/components/date-picker/evidence/govuk-date-input/6.6.0/`
- `reports/components/date-picker/evidence/duet-date-picker/1.4.0/`
- `reports/experiments/date-picker-lab/evidence/`
- `reports/components/date-picker/registry.json`

## Unresolved limitations

- No manual AT; no Safari/Firefox/Edge; no iOS/Android.
- GOV.UK/Duet pages are isolated component pages, not complete applications.
- Local harness modifications are labelled; no attempt was made to make them look upstream.
- Duet is archived; the contrast finding may not be maintained.
- React Spectrum is a candidate, not installed; USWDS 3.14.0 is pinned and implemented.
