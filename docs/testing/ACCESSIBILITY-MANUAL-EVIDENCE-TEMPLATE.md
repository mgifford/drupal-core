# Manual accessibility evidence record (template)

Copy this into a Markdown or JSON record. Do not mark a task `VERIFIED` until a reviewer has checked the evidence and the target/browser/AT combination.

```yaml
record_version: 1
date: YYYY-MM-DD
assessor: ''            # initials/public handle; do not include private data
review_status: draft    # draft | reviewed | disputed
target:
  product: drupal-core
  revision: ''          # full commit/release
  url: ''
  drupal_version: ''
  php_version: ''
  database: ''
  theme: ''
  modules: []
  recipes: []
task_id: ''
state_ids: []
environment:
  browser: ''
  browser_version: ''
  os: ''
  viewport: ''
  zoom: ''
  display:
    color_scheme: ''
    forced_colors: false
    reduced_motion: ''
    text_spacing: ''
  assistive_technology:
    name: ''
    version: ''
    voice: ''
    keyboard_layout: ''
procedure:
  - step: ''
    expected: ''
    observed: ''
    focus_after: ''
    announcement: ''
    result: PASS # PASS | FAIL | INCONCLUSIVE | NOT_RUN
evidence:
  screenshots: []
  recording: ''
  html_fragment: ''
standards:
  wcag_candidates: []
  atag_candidates: []
limitations: []
notes: ''
```

Reviewer must confirm:

- target and environment are recorded;
- task/state IDs exist in the inventory;
- expected and observed outcomes are separate;
- focus and announcements are from observation, not inference;
- skipped/untested combinations are explicit;
- no WCAG/ATAG conformance claim is made from one task;
- AI-generated interpretation, if any, is labelled and reviewed.
