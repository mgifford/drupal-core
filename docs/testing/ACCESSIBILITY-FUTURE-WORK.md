# Accessibility infrastructure future work

Informed by Wagtail. No item here is implemented in this round. Each needs owner review, a target revision and evidence before adoption.

| Opportunity | Relevance | Drupal anchor / research question | Primary reference |
| --- | --- | --- | --- |
| Independent appearance/contrast preferences | ATAG Part A; display customization | Where should preferences live (user, theme, browser)? How tested across Claro/Gin/forced colors? | [Wagtail #11711](https://github.com/wagtail/wagtail/issues/11711), [account settings](https://guide.wagtail.org/en/reference/account-settings/) |
| Progressive disclosure | Cognitive accessibility; complex forms | Which form sections can collapse without hiding errors/context? | [Wagtail editor](https://github.com/wagtail/wagtail/blob/main/client/src/controllers/PreviewController.ts), Drupal Form API `details` |
| Accessible reordering | Keyboard/non-drag alternative | Does the component order control expose names, positions and live status? | Drupal tabledrag; Wagtail InlinePanel |
| Contextual component descriptions | Accessible component selection | Can block/component choosers describe purpose without hover? | Wagtail chooser tests; Drupal Layout Builder |
| Autosave and deferred validation | Work preservation/error recovery | Does autosave create status spam, focus loss or time-limit issues? | [Wagtail #13570](https://github.com/wagtail/wagtail/issues/13570) |
| Accessible revision comparisons | Editorial review/regression detection | Are diffs navigable and announced without visual-only color coding? | Drupal revisions; [Wagtail #8660](https://github.com/wagtail/wagtail/issues/8660) |
| Checking and repair assistance | ATAG B.3.1/B.3.2 | Interoperate with Editoria11y/Sa11y; do not build another checker | [Wagtail #11063](https://github.com/wagtail/wagtail/discussions/11063), [#12187](https://github.com/wagtail/wagtail/issues/12187), [#12260](https://github.com/wagtail/wagtail/issues/12260) |
| Configurable keyboard shortcuts | Efficient/personalized access | Already prototyped in the keyboard experiment; needs Drupal runtime/AT evidence | [Wagtail #3949](https://github.com/wagtail/wagtail/issues/3949), Drupal #3532392 |
| Sustainability-aware authoring | WSG | Do not infer carbon from keystrokes; measure transfer/energy separately | [WSG](https://www.w3.org/TR/wsg/) |

## Known gaps to schedule

- Drupal task bindings for media insertion, validation recovery, complex form and date entry (no site available).
- Manual AT sessions; no result exists yet.
- Native picker and mobile platform evidence.
- Drupal `datetime` element, `datetime-local` and Claro/Gin rendering.
- Cache/AJAX/translation/isolation tests for the keyboard module.
- Restoration/retirement of the keyboard and label-in-name contracts from `d8a45b3fe0`.
- Evidence manifest writer support for task/state IDs and scan status.
- Coverage for the 9 unbound components in the initial inventory.

## AI extension point

Keep infrastructure functional without AI. AI may propose scenarios, explore states or draft interpretation, but its output must retain provenance/review status. It must never mark an unexecuted requirement as passed. Known fixtures from Record a Goose Sighting are candidates for positive/negative validation, not a mandatory dependency.
