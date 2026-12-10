# Proportionate accessibility CI

The new `accessibility-infrastructure.yml` workflow is deliberately tiered. It does not run every expensive check on documentation-only changes.

## Tiers

| Context | Checks | Why |
| --- | --- | --- |
| Local / pre-commit | inventory validation, task/spec consistency, unit tests, targeted fixture spec | Fast feedback; catch schema/task drift |
| Pull request (infrastructure paths) | inventory + recipe/schema checks + all static observatory tests + existing static experiments | Deterministic, no Docker/site |
| Scheduled / manual | Drupal-site smoke, axe crawl, Guidepup, multi-scanner, AT sessions | Expensive, environment-dependent |
| Release assessment | pinned Drupal 11/12, representative tasks, manual AT, evidence manifest, OpenACR/ATAG drafting | Evidence, not CI green |

## Commands

```sh
npm run a11y:inventory
npm run a11y:coverage
npm run test:observatory
npm run test:experiments
```

Drupal-site commands remain documented in [PLAYWRIGHT.md](PLAYWRIGHT.md); they are **not** made a PR gate until a disposable site is reliably available.

## Gates

- Inventory schema/reference validation must pass.
- A binding with status `PENDING` fails validation.
- Fixture tests must pass; an axe execution error or violation fails.
- Incomplete axe results are attached and annotated; they are not silently treated as clean.
- Do not fail a docs-only PR by running browsers/scanners.
- Do not reward improved scores produced by deleting tests, widening exclusions or reducing state coverage; coverage report must show gaps.

## Artifacts

- `reports/observatory-results.json`
- `reports/observatory-test-results/`
- `reports/accessibility-coverage.json`
- `docs/testing/ACCESSIBILITY-COVERAGE.md`
- test attachments: axe JSON, state JSON, aria snapshots, focus records, screenshots.

## Not yet automated

- Drupal installation and task bindings.
- Manual keyboard/AT sessions.
- Native picker/mobile observations.
- Cross-browser runs (Chromium only).
