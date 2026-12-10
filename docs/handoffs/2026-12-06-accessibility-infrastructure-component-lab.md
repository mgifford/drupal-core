# Handover — accessibility infrastructure and component laboratory

Date: 2026-12-06 (Asia/Bangkok). No commit, push, publication, issue or PR was made. No Drupal core files were modified.

## What landed

- Task/state/component inventory: `config/accessibility/inventory.yml`, `components.yml`, `task-bindings.yml`.
- Schemas and validators: `schemas/accessibility-*.schema.json`, `scripts/accessibility/`.
- Reusable Playwright helpers: `tests/playwright/lib/a11y/` (readiness, focus, dialog, validation, scan statuses, display profiles, state records).
- Fixture workflows: media insertion (`reports/experiments/observatory-fixtures/`), validation recovery and complex form (existing Form Outline), date-picker lab (`reports/experiments/date-picker-lab/`).
- Coverage/reporting: `reports/accessibility-coverage.json`, `docs/testing/ACCESSIBILITY-COVERAGE.md`; old 18/100 matrix marked historical.
- Component registry: `config/components/registry.yml`, per-implementation manifests, `procedures.yml`, candidates.
- Actual component subset: native HTML (existing lab), GOV.UK Frontend 6.6.0 extracted component, Duet 1.4.0 and USWDS 3.14.0 packaged libraries; React Spectrum and Drupal/Wagtail blocked/candidates.
- Public page: `reports/components/date-picker/index.html` and `reports/components/index.html`.
- Versioned evidence: `reports/components/date-picker/evidence/<implementation>/<release>/`.
- Upstream release check: `scripts/components/check-upstream.mjs`, weekly `.github/workflows/component-upstream-check.yml`.
- CI: `.github/workflows/accessibility-infrastructure.yml` (inventory/coverage/registry + fixture suite).
- Documentation: `docs/testing/ACCESSIBILITY-INFRASTRUCTURE.md`, `COMPONENT-REGISTRY.md`, `COMPONENT-RESULTS.md`, `COMPONENT-ROADMAP.md`, `COMPONENT-UPSTREAM-DRAFTS.md`, `DATE-PICKER-*`, `WAGTAIL-LESSONS.md`, manual/evidence/CI/contributing docs.

## Results

- `node scripts/accessibility/validate-inventory.mjs`: PASS, 4 tasks / 18 components / 5 bindings.
- `node scripts/components/validate-registry.mjs`: PASS, 4 implementations / 4 candidates / 6 procedures.
- `node scripts/components/check-upstream.mjs`: GOV.UK 6.6.0 and Duet 1.4.0 current.
- `npm run test:observatory` equivalent: **15/15 passed** (Chromium, local static server).
- `test:experiments`: **57 passed, 4 skipped** (2 Drupal Form Outline + 2 Drupal keyboard tests skipped without a site).
- `node --test tests/unit tools`: **126 passed, 3 failed** due pre-existing missing `ajv`/`lighthouse` packages in the local root environment.
- DDEV/Docker unavailable: no Drupal/Wagtail install, PHPUnit, cache, translation or manual AT run. A 2026-12-06 retry started Docker Desktop; its socket returned “Docker Desktop is unable to start”, and `docker desktop restart` hung even with wider local access. Docker’s own log/control files were sandbox-denied. No project data was changed.

## Findings

- Duet 1.4.0 default theme: calendar month/year/weekday labels are 2.19:1 (`#afafaf` on white); axe `color-contrast`; upstream archived. Recorded, not hidden. No local theme override.
- USWDS 3.14.0: calendar day buttons use `aria-selected`; axe `aria-allowed-attr` (critical) on 35 buttons. Recorded, not hidden. Assets unmodified.
- GOV.UK error markup needs a local `[hidden]` rule because `.govuk-error-message` overrides the HTML hidden state; documented as a harness modification.
- Closed calendar dialog yields `aria-valid-attr-value` incomplete; recorded as incomplete, not clean.
- Forced-colors header/error contrast fixes were applied to the shared fixture CSS.
- Drupal/Wagtail actual environments remain blocked; do not present fixture results as Drupal/Wagtail evidence.

## Next steps

1. Run Drupal 11/12 (Default Admin) and Wagtail date-picker adapters; add pins and evidence.
2. Run manual AT matrix per task; update bindings.
3. Add USWDS/React Spectrum adapters only after pinning/isolating.
4. Add source-commit change detection beyond npm latest.
5. Review component comparison page copy/links and publish after owner approval.
6. Decide whether to commit this branch; nothing is committed yet.
