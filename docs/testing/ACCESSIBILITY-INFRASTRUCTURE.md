# Accessibility testing infrastructure

This is the entry point for the Observatory's task-level accessibility work.

| Document | Purpose |
| --- | --- |
| [ACCESSIBILITY-INFRASTRUCTURE-GAP-ASSESSMENT.md](ACCESSIBILITY-INFRASTRUCTURE-GAP-ASSESSMENT.md) | Verified/partial/historical/broken capabilities and corrections |
| [ACCESSIBILITY-TASK-INVENTORY.md](ACCESSIBILITY-TASK-INVENTORY.md) | Task/state/component schema and binding rules |
| [COMPONENT-REGISTRY.md](COMPONENT-REGISTRY.md) | Registry, manifests, fidelity, adapters and change detection |
| [COMPONENT-RESULTS.md](COMPONENT-RESULTS.md) | Current GOV.UK/Duet/native/lab results and known finding |
| [COMPONENT-ROADMAP.md](COMPONENT-ROADMAP.md) | Prioritized future component research |
| [COMPONENT-UPSTREAM-DRAFTS.md](COMPONENT-UPSTREAM-DRAFTS.md) | Draft upstream contributions (not submitted) |
| [ACCESSIBILITY-COVERAGE.md](ACCESSIBILITY-COVERAGE.md) | Generated coverage; explicitly not conformance |
| [ACCESSIBILITY-MANUAL-TESTING.md](ACCESSIBILITY-MANUAL-TESTING.md) | Keyboard/AT procedures and evidence requirements |
| [DATE-PICKER-LAB.md](DATE-PICKER-LAB.md) | Date/datetime pilot procedures and results |
| [DATE-PICKER-RESEARCH.md](DATE-PICKER-RESEARCH.md) | Documentary comparison and open questions |
| [WAGTAIL-LESSONS.md](WAGTAIL-LESSONS.md) | Transferable Wagtail practices and cautions |
| [ACCESSIBILITY-FUTURE-WORK.md](ACCESSIBILITY-FUTURE-WORK.md) | Bounded future-work register |
| [ACCESSIBILITY-CI.md](ACCESSIBILITY-CI.md) | Tiered CI strategy |
| [ACCESSIBILITY-CONTRIBUTING.md](ACCESSIBILITY-CONTRIBUTING.md) | How to add tasks, states, tests and AT evidence |

## Commands

```sh
npm run a11y:inventory
npm run a11y:coverage
npm run components:validate
npm run components:build
npm run test:observatory
npm run test:components
```

## Current status (2026-12-06)

- 4 task definitions, 18 components, 5 bindings.
- 4 fixture tasks verified; 0 Drupal tasks verified; 0 manual/AT sessions.
- 15 browser tests passed locally (4 task workflows + 6 display profile checks + 4 component tests + 1 additional media cancel check).
- GOV.UK 6.6.0, Duet 1.4.0 and USWDS 3.14.0 actual components checked in Chromium; Duet contrast and USWDS aria-selected findings recorded.
- DDEV/Docker did not respond on 2026-12-06; no Drupal/Wagtail site was installed at that time. Docker was recovered on 2026-12-07 and Form Outline was verified on Drupal 12; keyboard and component-lab Drupal targets remain unverified.
- The old 18/100 coverage matrix is historical and was corrected with a banner.

## Boundary

No Drupal core modification. No new test framework. No editorial checker. No public submission.
