# Accessibility testing exclusions and known gaps

Last reviewed: 2026-12-05. Exclusions are not passes. Each should have a reason and, where possible, an owner/issue and review date.

| Exclusion / gap | Reason | Current handling | Review |
| --- | --- | --- | --- |
| Drupal task bindings (media, validation, complex form, date) | Docker/DDEV did not respond in the 2026-12-05 session | Bindings absent/`IMPLEMENTED_UNVERIFIED`; fixture bindings are separate | Next DDEV-capable run |
| Manual keyboard/AT sessions | No participants/AT environment in session | `NOT_RUN`; procedures documented | Before release claim |
| Native browser picker UI | Platform-owned; not observable via Playwright/DOM | Manual procedure; evidence note | Each target platform |
| `aria-valid-attr-value` incomplete on date lab | Closed dialog referenced by `aria-controls`; axe cannot resolve hidden target | Recorded as `INCOMPLETE`, not clean | Test whether removing `aria-controls` when closed is preferable |
| Forced-colors `color-contrast` | Axe initially flagged header/error text; fixed with CanvasText/Canvas, then rechecked | Evidence shows no current violation | Recheck per browser |
| 9 unbound components | No representative task yet | Listed in coverage as unbound | Backlog |
| Full static experiments suite | Relevant but separate from task infra | Last static run 62 passed, 5 skipped (3 Drupal form outline, 2 Drupal keyboard) | Rerun on change |
| Multi-scanner crawl | Needs site/Drush | Existing code unverified in this session | DDEV-capable run |
| Guidepup virtual/real VoiceOver | Dependencies/browser/AT not installed | Existing specs unverified | Dedicated environment |
| Cross-browser | Only Chromium available | No Firefox/WebKit result | Add projects when installed |
| Old `USER-STORY-COVERAGE-MATRIX.md` | Generated from a removed suite | Historical banner; new coverage report | Retire/regenerate with owner approval |
| AI-generated triage | Not a verification method | Extension point only | Separate review |

## Policy

Do not improve a score by deleting a test, widening an axe exclusion or reducing state coverage without recording the loss here and in the coverage report. Do not report `INCOMPLETE`, `SKIPPED`, `NOT_RUN` or `INFRASTRUCTURE_ERROR` as a pass.
