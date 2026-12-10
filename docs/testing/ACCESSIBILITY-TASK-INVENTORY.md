# Accessibility task and interaction-state inventory

The inventory extends [USER-STORIES.md](../../USER-STORIES.md) rather than replacing it. Story IDs such as `2.4` and `5.1` remain the human-facing set; the inventory adds portable task IDs, components, states, expected outcomes and standards references.

## Files

| File | Purpose |
| --- | --- |
| `config/accessibility/inventory.yml` | Tasks, assessment targets, states, outcomes, standards references |
| `config/accessibility/components.yml` | Initial component inventory and Drupal areas/configurations |
| `config/accessibility/task-bindings.yml` | Which runner/spec/target observed each task, and the observed status |
| `schemas/accessibility-inventory.schema.json` | Interchange schema for the inventory |
| `schemas/accessibility-bindings.schema.json` | Interchange schema for bindings |
| `scripts/accessibility/validate-inventory.mjs` | Cross-file/reference validation |
| `scripts/accessibility/generate-coverage.mjs` | Coverage report; never treats bindings as conformance |

## Stable IDs

- Task: lowercase letters, digits, `_`, `.`, `-`; e.g. `media.insert_existing_image`.
- State: scoped to a task; e.g. `media_library_open`.
- Component: e.g. `media_library`, `validation_summary`.
- Assessment target: `drupal-core-site`, `observatory-fixture`, `date-picker-lab`.
- Test binding: a task + target + runner + spec/test title + method + status.

IDs are never reused for a different meaning. Add a new task instead of renaming one after evidence exists.

## Status vocabulary

| Status | Meaning |
| --- | --- |
| `VERIFIED` | The bound test/procedure ran on the stated target and passed |
| `VERIFIED_FIXTURE` | A synthetic/static fixture passed; **not** Drupal |
| `IMPLEMENTED_UNVERIFIED` | Code exists, but no eligible run was performed |
| `NOT_RUN` | Planned, not executed (including no site/AT) |
| `SKIPPED` | Explicitly skipped; the reason is in notes |
| `INCONCLUSIVE` | The run/evidence does not establish the outcome |
| `FAIL` | The bound check failed |
| `PENDING` | Temporary authoring value; validation fails until replaced |

`coverage` counts definitions and bindings. It is not a WCAG or ATAG score.

## Add a task

1. Check `USER-STORIES.md` for an existing story and reuse its ID.
2. Add the task to `inventory.yml` with actor, intent, components, prerequisites, states, outcomes and standards references.
3. Do not put selectors, Drupal field names or Playwright code in the task.
4. Add a component if one is missing; record Drupal areas/configurations and whether it is in the first representative slice.
5. Add a binding only after choosing a runner and target. Use `IMPLEMENTED_UNVERIFIED`/`NOT_RUN` until execution.
6. Run:

```sh
npm run a11y:inventory
npm run a11y:coverage
```

7. If the task is exercised by Playwright, annotate the test with `annotateTask()` and record states with `recordState()`.

## Gherkin

`docs/testing/experiments/accessibility-tasks.feature` is a human-readable
representation of the four tasks. It is not run by Cucumber or Behat; the
Playwright specs are the executable bindings. Keep the feature file aligned
with task/state IDs when adding a task.

## Add a state

A state describes a user-recognisable moment, not a click. Prefer 4–8 states for a task. Include the state where the error occurs, the state where it is corrected, and the final outcome. Do not claim a state was evaluated unless the test/procedure observed it.

## Component sampling

The initial inventory lists 18 common components but only 9 are linked to a task. Unlinked components are explicit gaps, not implied coverage. New tasks should target representative configurations; do not attempt every component × theme × display combination.

## Standards mappings

WCAG/ATAG references are candidates, not conformance findings. A test can pass without establishing the referenced criterion. Manual procedures must record the actual observation and uncertainty.
