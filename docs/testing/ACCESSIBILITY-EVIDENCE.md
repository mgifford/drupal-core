# Accessibility evidence records

The Observatory uses its existing evidence manifest, not a parallel format. The 0.2.0 manifest schema now accepts optional scenario fields:

- `task_id`: a task ID from `config/accessibility/inventory.yml`;
- `state_ids`: state IDs observed in that scenario;
- `evaluation_method`: `automated`, `manual`, or `automated+manual`.

These are optional so existing 0.1.0/0.2.0 manifests remain valid.

## Task/state evidence from Playwright

`tests/playwright/lib/a11y/` writes, per checkpoint:

- `state-<task>-<state>.json` — task/state, URL, title, active element, viewport, screenshot name;
- `aria-<task>-<state>.txt` — accessible-tree snapshot;
- `focus-<task>-<state>.json` — active-element details;
- `axe-<label>.json` — unmodified axe result (violations + incomplete);
- `axe-<label>-error.txt` — scanner execution error.

Playwright attachments are preserved because `playwright.observatory.config.ts` sets `preserveOutput: 'always'`. These are raw artifacts; do not publish them without sanitisation.

## Status semantics

| Status | Meaning |
| --- | --- |
| `NO_VIOLATIONS` | axe ran and returned no violations and no incomplete results |
| `VIOLATIONS` | axe returned confirmed rule violations |
| `INCOMPLETE` | axe could not determine one or more results; not clean |
| `FAILED` | scanner/test execution failed |
| `INVALID_SETUP` | axe missing, import failure or invalid fixture |
| `TIMEOUT` | scanner/test timeout |
| `NOT_RUN` | no checkpoint executed |

An incomplete result is kept in the manifest as `needs-review`, never converted to a pass. A `SKIPPED` task is not a pass. An `INFRASTRUCTURE_ERROR` is not a pass.

## Example scenario fragment

```json
{
  "scenario_id": "media-insert-fixture",
  "title": "Insert an existing image and recover from missing alt text",
  "task_id": "media.insert_existing_image",
  "state_ids": ["media_library_open", "image_inserted", "alt_required_error", "article_saved"],
  "evaluation_method": "automated",
  "attempts": []
}
```

The full attempt/action/request structure remains in the existing schema. Task/state IDs link coverage to evidence without replacing scanner findings or human review.

## Human evidence

Manual/AT records must include the fields in [ACCESSIBILITY-MANUAL-TESTING.md](ACCESSIBILITY-MANUAL-TESTING.md). A human-confirmed finding uses the existing `verification` field; AI-generated interpretation must remain visibly separate and reviewed.
