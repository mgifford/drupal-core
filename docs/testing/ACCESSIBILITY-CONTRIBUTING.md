# Contributing accessibility evidence

## Add a task

1. Find the existing `USER-STORIES.md` story. Do not create a parallel story catalogue.
2. Add the task/state/components/references to `config/accessibility/inventory.yml`.
3. Run `npm run a11y:inventory` and `npm run a11y:coverage`.
4. Add a binding only after running something. Use `IMPLEMENTED_UNVERIFIED` or `NOT_RUN` until then.
5. For Playwright, use `tests/playwright/lib/a11y/` helpers and annotate:
   - `annotateTask(testInfo, taskId, stateId)`
   - `recordState(...)`
   - `scanState(...)` at meaningful checkpoints.
6. Run the smallest relevant spec:

```sh
cd tests/playwright
npx playwright test --config=playwright.observatory.config.ts observatory/<spec>.ts
```

## Add a component

Add it to `config/accessibility/components.yml` with Drupal areas, representative configurations and a linked task or an explicit `—`. Unlinked is a gap, not coverage.

## Add a Drupal binding

Only mark `VERIFIED` after running on the exact target. Record revision, Drupal/PHP/theme/modules/recipes, browser, viewport, worker, task/state, and limitations. A fixture run is `VERIFIED_FIXTURE`, never `VERIFIED`.

## Submit manual/AT evidence

Use [ACCESSIBILITY-MANUAL-TESTING.md](ACCESSIBILITY-MANUAL-TESTING.md). Include the evidence fields and a recording/screenshot. External contributors do not need the full Observatory; maintainers review and update the binding.

## Do not

- Do not claim WCAG/ATAG conformance from axe.
- Do not report a skipped or incomplete check as a pass.
- Do not add a selectors-only “test” that never asserts a task outcome.
- Do not add a new test framework or a second evidence schema.
- Do not push/publish/submit externally without owner approval.
