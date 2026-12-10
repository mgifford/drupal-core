# Lessons learned: Drupal authoring experiments

Date: 2026-12-09. Scope: the Form Outline, contextual alternative text,
personalized keyboard access, accessibility task infrastructure and cross-project
component laboratory experiments in this fork. This is an engineering
retrospective, not a conformance report.

## What was built

| Experiment | Main artifacts | Verified status at close-out |
| --- | --- | --- |
| [Form Outline](form-outline/README.md) | Static prototype, `form_outline` module, recipe, Gherkin, Playwright, PHP checks | Static 14/14; module fixture 5/5; Drupal 12 site 3/3; Drupal 11, PHPUnit and manual AT NOT_RUN |
| [Contextual alternative text](contextual-alt-text/README.md) | Static prototype, five contexts, checker, HTML/JSON inspection, optional simulated AI | Static tests verify the prototype; Drupal integration is a proposal, not implemented |
| [Personalized keyboard access](keyboard-shortcuts/README.md) | Static prototype, command registry, preferences, conflict catalogue, module, recipe | Static 16/16 and module fixture 5/5; Drupal runtime and manual AT NOT_RUN |
| Accessibility task infrastructure | Inventory, bindings, reusable a11y helpers, fixtures, coverage report, manual/AT procedures | Fixture workflows verified; Drupal-site bindings remain unverified |
| Instrument sensitivity pilot | Planted-defect cases against the Form Outline fixture, with evidence | 5/5 cases executed; known-good baseline stayed quiet and each intended detector caught its defect |
| Component laboratory | Pinned GOV.UK, Duet, USWDS and native implementations; manifests, procedures, evidence, comparison page | 5 implementations; 4/4 component tests; 15/15 observatory suite; known upstream findings recorded |

The detailed evidence is in the linked experiment READMEs and in
[`reports/`](../../reports/). Coverage is not conformance, and fixture evidence
is not Drupal evidence.

## Lessons

### 1. A fixture is not the framework

The Form Outline module passed its PHP fixture and JavaScript fixture, then
failed on a real Drupal 12 form with a `TypeError`: render-array children can
have integer keys, while `sectionId()` accepted only `string`. A later seed run
failed on a Drupal 12 API removal (`FileSystemInterface::EXISTS_REPLACE`).
The recipe also failed because an included core recipe was resolved relative to
`fixtures/recipes`; it needed the root-relative
`core/recipes/basic_html_format_editor`.

**Action:** keep a small opt-in real-runtime test for every integration that
claims core compatibility. Fixture tests are necessary, not sufficient.

### 2. A green suite can encode the wrong assumption

The first real Drupal test expected a “Menu settings” section that the tested
node form does not expose, and assumed every section was a `details` element
with an `open` attribute. The module was working; the test was not. We changed
the test to use the form’s actual sections, then added a meta-section focus
case and a real details-section case.

**Action:** derive integration assertions from observed markup, not from a
fixture label or an older theme. Re-read the test when a framework version
changes.

### 3. Verify the environment, then verify the feature

Most of the delay was environmental: Docker Desktop had stuck processes after
a disk-full startup, and DDEV commands hung with no output. Once Docker was
restarted and DDEV could write its registry, the remaining failures were real
product bugs. Treating “DDEV hangs” as a product failure would have hidden the
actual code defects; treating it as a reason to stop would have left them.

**Action:** record `INFRASTRUCTURE_ERROR` separately, recover the runtime, then
run the feature checks. Do not report an environment failure as a test pass or
as a product defect.

### 4. Name the target explicitly

`DDEV_PROJECT_NAME` was used for the URL but not for `ddev exec`. Depending on
the working directory, that can target the wrong project. The fixed script uses
`ddev describe "$PROJECT"` and `ddev exec -p "$PROJECT"` and exits before
changing anything if the named project is absent.

**Action:** every destructive or state-changing command must print and validate
its target first. Prefer an isolated project and a database snapshot.

### 5. Count what is actually loaded

The Form Outline performance record originally reported 3 network requests
because it counted only code assets. The page also loads four local evidence
screenshots, so the corrected record is 7 requests and 561,419 transferred
bytes including documentation images. The code-only figure remains useful, but
it is not the page total.

**Action:** separate production/code assets from documentation/evidence assets
and state which one a metric describes.

### 6. Keep known failures visible

The component laboratory records the Duet default-theme contrast failure
(2.19:1) and the USWDS `aria-selected`-on-button failure (`aria-allowed-attr`,
critical, 35 nodes) in evidence and manifests. Tests may allow a specific known
finding, but they must assert it rather than turn the scan green.

**Action:** a known-finding allowance must name the rule, selector scope,
version and evidence path, and must fail on any additional rule.

### 7. Pin provenance, and do not confuse a candidate with an implementation

The registry distinguishes actual pinned implementations from candidates that
were only researched. GOV.UK, Duet and USWDS assets are vendored with version,
integrity/shasum, license, source notes and local-modification lists. Upstream
checks are npm-latest checks only; they do not prove source-commit equivalence
or automatically replace a tested version.

**Action:** a candidate is not “supported” until it has a pinned manifest, an
implementation page, procedures and evidence. Record the limitation of the
update mechanism.

### 8. Use one integration module, not one module per component

The experiments deliberately keep a single `form_outline` module and a single
`drupal_keyboard_access` module rather than creating a module for every
component. The component laboratory is static and cross-project; it does not
imply a Drupal module per component.

**Action:** separate reusable infrastructure from component demonstrations;
do not multiply installable modules to make a comparison page look complete.

### 9. Generated documentation drifts quickly

Stale counts appeared in several places: an old coverage matrix, Form Outline
performance totals, the component page saying USWDS was uninstalled, and the
experiments hub saying Form Outline was not installed. Each was corrected at
its source or in the generated documentation.

**Action:** keep one source of truth, regenerate generated files, and make
status text a required review item when a test result changes.

### 10. Separate static, browser, Drupal and assistive-technology evidence

The static pages can be verified without Drupal; the Drupal module cannot. The
Form Outline Drupal run is Chromium automation, not screen-reader evidence.
The manual test plan and the manual evidence template remain `NOT_RUN`. The
same rule applies to the keyboard module and the component lab.

**Action:** use explicit `PASS`, `FAIL`, `SKIPPED`, `NOT_RUN`,
`INCONCLUSIVE` and `INFRASTRUCTURE_ERROR` statuses. Do not aggregate them into
a single accessibility or sustainability score.

### 11. Prove that the test can fail

The instrument-sensitivity pilot injected four controlled defects into the Form
Outline fixture. The original scenario checked focus, error visibility and
`aria-current`, but stayed green when the error association was removed. The
accessible-description assertion was added; all five cases then passed as a
sensitivity check. A controlled defect is not a Drupal regression, and a
detector that cannot fail is not evidence.

**Action:** every new journey should have a known-good and known-defective
condition, or a recorded reason it cannot have one. Keep the defect definition
versioned with the scenario.

### 12. Close-out is part of the work

The experiments produced useful artifacts but also large trees of screenshots,
test results, vendored assets and local-only state. The close-out separates
source, generated evidence, local DDEV state and historical reports; it also
records what was not run.

**Action:** before publishing, review staged files, exclude generated test
results and local configuration, scan for secrets and local paths, rerun the
relevant checks, and disclose material AI involvement.

## Follow-up work

| Item | Status | Next step |
| --- | --- | --- |
| Drupal 11 Form Outline verification | NOT_RUN | Repeat the recipe and three browser tests on a pinned Drupal 11 site |
| Form Outline PHPUnit/kernel tests | NOT_RUN | Add unit coverage for `FormOutlineBuilder` and config gating |
| Keyboard module Drupal runtime | NOT_RUN | Enable the module on a disposable site; run the opt-in tests, permissions and cache-isolation checks |
| Manual keyboard and AT matrix | NOT_RUN | NVDA/VoiceOver/Dragon sessions using the manual evidence template |
| Component Drupal/Wagtail implementations | BLOCKED_ENVIRONMENT | Add pinned Drupal/Wagtail targets when a compatible environment exists |
| Source-commit-level upstream checks | NOT_IMPLEMENTED | Compare release commits and integrity, not only npm latest |
| CI execution of the new workflows | NOT_RUN | Push a branch, observe the workflows, and record the result |

## Reproduce the checks

```sh
node scripts/accessibility/validate-inventory.mjs
node scripts/components/validate-registry.mjs
node scripts/components/build-date-picker-page.mjs
node scripts/form-outline/validate-recipe.mjs
php tests/php/form-outline-builder-test.php
php scripts/form-outline/check-core-compat.php

cd tests/playwright
npx playwright test --config=playwright.observatory.config.ts
npx playwright test --config=playwright.experiments.config.ts \
  experiments/form-outline.spec.ts experiments/form-outline-module.spec.ts
```

The real Drupal checks require an installed, disposable site and explicit
credentials; see [`docs/experiments/form-outline/README.md`](form-outline/README.md).
