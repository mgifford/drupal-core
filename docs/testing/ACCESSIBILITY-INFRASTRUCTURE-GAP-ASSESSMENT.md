# Accessibility testing infrastructure — gap assessment

Date: 2026-12-05. Scope: the Observatory's existing browser/PHPUnit/Guidepup/scanner/evidence infrastructure. No Drupal core files were modified. No site was changed.

This is a working assessment, not a claim that the repository is fully covered. It distinguishes **verified**, **implemented but unverified**, **historical**, **broken/misleading**, and **new in this round**.

## What already works

| Capability | Evidence | Status |
| --- | --- | --- |
| Pinned source fetch and provenance (`sources`) | Prior audit and 40 tests; docs/testing/SOURCES.md | VERIFIED historically |
| `doctor` read-only environment check | Prior audit | VERIFIED |
| Smoke suite (5 tests, 6 scenarios) | Passed 2026-11-23 against a DDEV site | VERIFIED historically |
| Login axe scan + baseline helper | Passed; 4 baseline unit tests | VERIFIED historically |
| Multi-page axe crawl (24 pages) with evidence manifest and theme restore | Passed 2026-11-24; baseline re-recorded 2026-11-27 | VERIFIED historically |
| Evidence manifest schema 0.2.0 and recorder/compare tools | Code + unit tests | IMPLEMENTED / partially verified |
| Playwright MCP isolation | Opened login page; cross-origin navigation blocked | VERIFIED historically |
| Guidepup virtual-screen-reader and real VoiceOver specs | Code and discovery | IMPLEMENTED_UNVERIFIED |
| Multi-scanner crawl (axe + IBM Equal Access) | Code | IMPLEMENTED_UNVERIFIED |
| Keyboard/form/contextual experiments | 57 static/browser checks passed 2026-12-05 | VERIFIED for static fixtures |

## What was misleading or incomplete

| Gap | Evidence | Correction in this round |
| --- | --- | --- |
| `USER-STORY-COVERAGE-MATRIX.md` claimed 18 automated stories from `core/tests/playwright/accessibility-workflows.spec.js`, which is absent. | File points at a removed suite; generator is gone. | Annotated historical/superseded; new inventory and generated coverage report. |
| `reports/coverage-metrics.json` reported 18/100 automation without a live runner. | Generator path missing. | Marked historical with a warning and `supersededBy`. |
| Task intent, implementation state and test status were mixed in docs. | USER-STORIES entries contain workflow/path/pass criteria but no stable state/binding record. | `config/accessibility/inventory.yml` + `task-bindings.yml` + schemas. |
| No reusable focus/dialog/readiness/scan-status assertions across specs. | Each spec reimplemented axe and ad-hoc waits. | `tests/playwright/lib/a11y/` helpers. |
| axe failures/incomplete/errors were not consistently distinguished. | Existing login scan has a good baseline; other specs return only violations. | `scanState()` statuses: `NO_VIOLATIONS`, `VIOLATIONS`, `INCOMPLETE`, `ERROR`, `NOT_RUN`. |
| No portable task-level workflow with state checkpoints. | Smoke suite is page-level; experiments are separate. | Four task definitions and three fixture workflows + date lab. |
| Date/datetime comparative research absent. | Wagtail #12487 exists; Drupal #3081515 active. | Date-picker lab, test procedures and research record. |
| Display-preference checks were scattered. | Form-outline has narrow/dark/forced checks; other suites do not. | `applyDisplayProfile()` and a six-profile date-lab matrix. |
| CI only ran the static experiments workflow. | `.github/workflows/experiments.yml` | New `accessibility-infrastructure.yml` tier. |
| No structured manual/AT procedure or evidence template. | Existing Guidepup docs are tool-specific. | Manual procedure + AT evidence requirements. |

## What remains unverified

- No Drupal site was available: Docker/DDEV did not respond. All Drupal task bindings are `IMPLEMENTED_UNVERIFIED` or absent; none is a pass.
- No manual keyboard or assistive-technology session was performed.
- No Drupal Media Library, Form API, Date/Datetime element, Claro/Gin or Navigation behaviour was exercised.
- No native browser picker (macOS/Windows/iOS/Android) was observed.
- Guidepup virtual and real VoiceOver runs, multi-scanner crawl, cache tests, translation and recipe application remain unverified in this session.
- The new fixtures are synthetic and must not be presented as Drupal evidence.

## Priority next steps

1. Restore a working DDEV target and run the four task bindings against a pinned Drupal 11/12 site.
2. Add the date/datetime Drupal element and a Media Library workflow to the Drupal bindings; run the same state assertions.
3. Record one manual AT session per task using the procedure document; keep it `NOT_RUN` until then.
4. Extend the evidence manifest writer to include task/state IDs and scan status; add a schema example.
5. Add the new CI workflow to branch protection once it is green on GitHub.
6. Restore or deliberately retire the old keyboard/label-in-name contracts from `d8a45b3fe0`, one at a time.

## Boundaries respected

- No Drupal core modification.
- No second testing framework; this uses Playwright, axe-core, existing evidence and the static server.
- No editorial checker or repair engine.
- No push, publication, issue or PR.
