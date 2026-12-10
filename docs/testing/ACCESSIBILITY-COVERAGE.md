# Accessibility task coverage

<!-- GENERATED FILE. Run `npm run a11y:coverage`. Do not edit by hand. -->

Generated: 2026-12-05T18:30:50.931Z
Inventory updated: 2026-12-05

> **Coverage is not conformance.** A fixture run does not establish Drupal behaviour. A task with a fixture binding and no Drupal/manual binding is a Drupal gap. An axe checkpoint is not a WCAG pass.

## Summary

- Task definitions: **4**
- Verified with a Drupal target: **0**
- Verified on a static fixture only: **4**
- Verified manual/AT binding: **0**
- Components in inventory: **18**; with at least one linked task: **9**
- Existing user-story IDs linked: **9**
- Task states: **23** defined; **23** explicitly observed by at least one binding

## Method, browser, display and AT coverage

- Methods: automated (5)
- Browsers: chromium (5)
- Assistive technology recorded: none
- Display profiles: dark (1), forced-colors (1), light (5), narrow (1), rtl (1), text-spacing (1)

AT counts are bindings that name an AT session. They are not proof that a session occurred; the binding notes/evidence must be reviewed. No manual AT session exists in this report.

## Status counts

| Status | Tasks with at least one binding |
| --- | ---: |
| VERIFIED | 0 |
| VERIFIED_FIXTURE | 4 |
| IMPLEMENTED_UNVERIFIED | 1 |
| NOT_RUN | 0 |
| SKIPPED | 0 |
| INCONCLUSIVE | 0 |
| FAIL | 0 |

## Tasks

| Task | Stories | Components | States observed | Fixture | Drupal | Manual | Bindings |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `media.insert_existing_image` | 2.4, 5.1, 5.7 | media_library, dialogs, text_inputs, validation_summary, status_messages | 7/7 | yes | — | — | observatory-fixture:VERIFIED_FIXTURE |
| `form.recover_from_validation_error` | 2.2, 3.2, 10.4 | text_inputs, textareas, validation_summary, details_disclosure, status_messages | 5/5 | yes | — | — | observatory-fixture:VERIFIED_FIXTURE |
| `form.navigate_complex_form` | 2.1, 10.7 | details_disclosure, checkbox_switch, validation_summary, status_messages, text_inputs | 5/5 | yes | — | — | observatory-fixture:VERIFIED_FIXTURE<br>drupal-core-site:IMPLEMENTED_UNVERIFIED |
| `date.enter_and_correct` | 2.5, 3.2 | date_time_inputs, dialogs, validation_summary, status_messages | 6/6 | yes | — | — | date-picker-lab:VERIFIED_FIXTURE |

## Components

| Component | Linked tasks | Fixture-verified tasks | Drupal-verified tasks |
| --- | --- | --- | --- |
| Date and datetime inputs (`date_time_inputs`) | date.enter_and_correct | date.enter_and_correct | — |
| Text inputs (`text_inputs`) | media.insert_existing_image, form.recover_from_validation_error, form.navigate_complex_form | media.insert_existing_image, form.recover_from_validation_error, form.navigate_complex_form | — |
| Textareas (`textareas`) | form.recover_from_validation_error | form.recover_from_validation_error | — |
| Select controls (`select_controls`) | — | — | — |
| Autocomplete (`autocomplete`) | — | — | — |
| Checkboxes and switches (`checkbox_switch`) | form.navigate_complex_form | form.navigate_complex_form | — |
| Radio groups (`radio_group`) | — | — | — |
| Details and disclosure controls (`details_disclosure`) | form.recover_from_validation_error, form.navigate_complex_form | form.recover_from_validation_error, form.navigate_complex_form | — |
| Vertical tabs (`vertical_tabs`) | — | — | — |
| Dialogs (`dialogs`) | media.insert_existing_image, date.enter_and_correct | media.insert_existing_image, date.enter_and_correct | — |
| Tables (`tables`) | — | — | — |
| Drag-and-drop interfaces (`drag_drop`) | — | — | — |
| Rich-text editing controls (`rich_text`) | — | — | — |
| Media selection (`media_library`) | media.insert_existing_image | media.insert_existing_image | — |
| File uploads (`file_upload`) | — | — | — |
| Validation summaries (`validation_summary`) | media.insert_existing_image, form.recover_from_validation_error, form.navigate_complex_form, date.enter_and_correct | media.insert_existing_image, form.recover_from_validation_error, form.navigate_complex_form, date.enter_and_correct | — |
| Status messages (`status_messages`) | media.insert_existing_image, form.recover_from_validation_error, form.navigate_complex_form, date.enter_and_correct | media.insert_existing_image, form.recover_from_validation_error, form.navigate_complex_form, date.enter_and_correct | — |
| Pagination (`pagination`) | — | — | — |

## State gaps


## Standards references (task definitions)

- WCAG candidates: 1.1.1 (1), 1.3.1 (1), 1.4.10 (1), 2.1.1 (3), 2.1.2 (1), 2.4.1 (1), 2.4.3 (4), 2.4.7 (1), 3.3.1 (3), 3.3.3 (1), 4.1.2 (1), 4.1.3 (1)
- ATAG candidates: B.2.3 (1)

These are candidate mappings from task intent, not conformance results.

## Gaps

- `media.insert_existing_image`: Fixture verified only; Drupal target not run.
- `form.recover_from_validation_error`: Fixture verified only; Drupal target not run.
- `form.navigate_complex_form`: Fixture verified only; Drupal target not run.
- `date.enter_and_correct`: Fixture verified only; Drupal target not run.

## Unbound components

- `select_controls`
- `autocomplete`
- `radio_group`
- `vertical_tabs`
- `tables`
- `drag_drop`
- `rich_text`
- `file_upload`
- `pagination`

## Exclusions and limitations

- Native browser picker UIs and mobile OS pickers are not observable through this harness.
- No manual assistive-technology session is recorded in this report.
- DDEV/Docker was unavailable in the 2026-12-05 run, so no Drupal task was executed.
- The old `USER-STORY-COVERAGE-MATRIX.md` is historical; its 18 automated stories pointed at a deleted suite.
