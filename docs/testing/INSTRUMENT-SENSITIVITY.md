# Monitoring-instrument sensitivity

Status: pilot, 2026-12-09. One scenario, executed. This document describes how
the Observatory checks that a test can detect the defect it claims to cover,
what the first pilot measured, and when the check must be repeated.

## Why this exists

A passing test only carries information if it can fail for the reason it
claims to evaluate. A green tick from a scenario that cannot see a broken
error association is not evidence that error associations work.

This pilot separates two questions that are easy to conflate:

- **Software quality:** does the tested build behave correctly?
- **Instrument sensitivity:** can this scenario and these assertions tell a
  correct build from an incorrect one?

A controlled defective fixture answers the second question only. A defect
planted by this repository is **not** an observed Drupal regression, and a
defect detected here says nothing about upstream Drupal.

## What the pilot tests

| Item | Value |
| --- | --- |
| Fixture | `reports/experiments/form-outline/` (synthetic static prototype) |
| Scenario | "Find an error in a collapsed section" in [form-outline.feature](experiments/form-outline.feature) |
| Known-good implementation | the published fixture, unmodified |
| Known-defective implementations | the same page and script, served with exactly one injected defect per case |
| Injection point | Playwright request interception (`page.route`), so there is no second copy of the fixture to drift |
| Detectors | four scenario assertions and the axe-core `label` rule |
| Execution | `tests/playwright/experiments/instrument-sensitivity.spec.ts` |
| Evidence | `reports/experiments/form-outline/evidence/instrument-sensitivity.json` |

The injection is deliberately narrow. A string anchor is required to be
present before the substitution happens; if it is missing, the case is
reported as `INFRASTRUCTURE_ERROR`, never as detection. This stops a fixture
edit from silently turning the check into a no-op.

## Method

For each selected defect the pilot records the seven items the Observatory
requires:

1. the behaviour being evaluated;
2. a known-good implementation;
3. a deliberately defective implementation;
4. the expected assertion or detection mechanism;
5. the actual result against both conditions;
6. the reason for any failure;
7. the limitations of the test.

A detector "signal" means its assertion failed or its rule fired. In the
unmodified fixture every signal must stay quiet. Under a known defect, the
detectors expected to catch it must signal, and the detectors that are blind
to it must stay quiet.

Result states used here:

- `BASELINE_OK`: the unmodified fixture produced no signal.
- `DETECTED`: every expected detector signalled and every blind detector stayed quiet.
- `NOT_DETECTED`: at least one expected detector stayed quiet, or a blind detector fired.
- `INFRASTRUCTURE_ERROR`: navigation, fixture injection or axe failed. This is never counted as detection.

## Results, 2026-12-09

| Known defect | Expected detector | Observed | Sensitivity |
| --- | --- | --- | --- |
| None (known good) | all detectors quiet | all quiet | `BASELINE_OK` |
| Error text shown, `aria-invalid` set, but `aria-describedby` never points at the error | computed accessible description includes the error | description check failed; focus, visibility and axe stayed quiet | `DETECTED` |
| Selecting the error no longer moves focus to the field | focus assertion | focus assertion failed | `DETECTED` |
| Visible `<label>` removed from the field | axe `label` and accessible name | both signalled | `DETECTED` |
| Error text and association in the DOM, error element stays hidden | visibility assertion | visibility failed; description stayed available | `DETECTED` |

The second row is the important one. Before this pilot the scenario checked
focus, error visibility and the section's `aria-current` state. All three
stayed green when the error association was removed. The scenario therefore
did not test the Gherkin step "the error should be identifiable".

## The change this forced

`tests/playwright/experiments/form-outline.spec.ts` now also asserts the
computed accessible description:

```ts
await expect(page.locator('#alt-text')).toHaveAccessibleDescription(/Alternative text is required/);
```

With that detector present the missing-association defect reports
`DETECTED`. The full experiments suite then passed 62 tests and skipped 5.
All five skips are Drupal-site experiments that need a running site (three
Form Outline and two keyboard-access tests); the five sensitivity cases are
new.

This is a change to the measuring instrument, not to the fixture or to Drupal.
It does not invalidate any published Drupal result, because the Form Outline
page is a synthetic experiment and has no longitudinal Drupal series.

## What axe-core does and does not catch

The pilot confirms the expected limit rather than assuming it:

- axe-core detected the removed label (`label`).
- axe-core did **not** detect the missing error association. No axe rule
  covers "this visible error is not programmatically associated".
- axe-core did **not** detect the hidden error text.
- The accessible-description check still found the hidden error text, so a
  hidden error can remain exposed to assistive technology while being
  invisible. The visibility assertion and the description assertion measure
  different things and both are needed.

## When to repeat the check

Re-run the sensitivity suite when any of these change, because the answer can
change without the fixture changing:

- Playwright version or browser revision;
- axe-core or another accessibility engine;
- scenario assertions or the accessible-name/description computation;
- accessibility-tree extraction or the fixture markup;
- performance or resource instrumentation;
- a new assessment method is added to the suite.

The check is small and offline: five tests, about nine seconds, no Drupal
site, Docker or network. It is suitable as an opt-in pre-flight before a
baseline comparison, not as a requirement for every ordinary assessment.

## Commands actually run

```bash
# 5 cases, known-good plus four defects
cd tests/playwright
./node_modules/.bin/playwright test --config=playwright.experiments.config.ts \
  experiments/instrument-sensitivity.spec.ts

# full static experiments suite after strengthening the scenario
./node_modules/.bin/playwright test --config=playwright.experiments.config.ts
```

Observed: 5 of 5 sensitivity cases passed in 9.1 s; the full experiments
suite passed 62 tests, skipped 5, in 51.3 s. Playwright `1.61.1`, axe-core
`4.11.4`, and Chromium reporting `149.0.7827.55`. The user agent is
Playwright's emulated Desktop Chrome string, not the host operating system.

## Limitations

- **One scenario.** Form error association and error navigation only. Dialog
  focus, keyboard access, forced colours, status announcements, performance
  and sustainability are not covered yet.
- **A synthetic fixture.** This is not Drupal core, a contributed module or a
  distribution. It validates the instrument, not the software under test.
- **Injected, not real defects.** The defects are string substitutions chosen
  by the author. They are a useful proxy but not a sample of real Drupal
  regressions.
- **axe version drift.** The spec uses the root `node_modules/axe-core`
  (`4.11.4`), while `tests/playwright/package.json` declares
  `@axe-core/playwright ^4.14.1`. The rule set can change between these. This
  should be pinned to one engine before the results are used for longitudinal
  comparison.
- **Browser revision drift.** Playwright `1.61.1` expects Chromium build
  `1228`. The sandbox could not install it, so the documented local fallback
  used a newer headless shell (build `1255`, Chrome `149.0.7827.55`). The
  fallback is skipped in CI, but the exact browser build must be recorded
  before results are compared over time.
- **No assistive-technology evidence.** Passing browser assertions does not
  establish WCAG conformance and does not replace screen-reader testing.
- **A slow detector can look like detection.** Each probe has a 1.5 s limit.
  A genuine asynchronous race in a future scenario could be misread. Setup
  failures are classified as `INFRASTRUCTURE_ERROR` to keep that distinct.
- **The suite tests the scenario, not the coverage model.** It does not show
  that the right components or journeys were chosen.

## Relationship to other projects

- **Drupal Core Lab** owns individual issue reproduction and before/after
  patch evaluation. This pilot does not reproduce that. A Core Lab
  reproduction can supply a real defective case later, which would replace
  one injected defect.
- **accessibility-skills** has its own planted-defect material. The approach
  here is deliberately a small adapter: one spec, one fixture, no generic
  mutation framework. If accessibility-skills already has a reusable fixture
  format, the next increment should consume it rather than grow this harness.
- **Open Scans** owns multi-engine execution and finding correlation. The
  `axe-label` detector here is a sensitivity probe, not a scan pipeline.

## Next increments

1. Add the same sensitivity shape to one Drupal-site scenario once Phase 3
   profiles exist (dialog focus or form error association), and keep the
   controlled fixture result separate from the Drupal result.
2. Pin one axe-core version for both the sensitivity spec and the crawl.
3. Reuse an accessibility-skills or Core Lab fixture where its format is
   compatible, instead of adding more local mutants.
4. Record the sensitivity result in the run manifest (Phase 8) so a change in
   detection is visible next to the Drupal comparison it affects.
