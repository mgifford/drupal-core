# Drupal authoring experiments

These are independent Observatory prototypes, not official Drupal features and
not conformance claims. Each experiment separates a static demonstration from
any Drupal module or runtime evidence.

| Experiment | What it explores | Current status |
| --- | --- | --- |
| [Form Outline](form-outline/README.md) | A form-aware outline for long content editing forms, with current-section state and validation error counts | Static and module fixtures pass; verified on Drupal 12.0-dev; Drupal 11, PHPUnit and manual AT NOT_RUN |
| [Contextual alternative text](contextual-alt-text/README.md) | One reusable image, five editorial purposes, contextual vs shared metadata and review state | Static prototype verified; Drupal integration is a proposal |
| [Personalized keyboard access](keyboard-shortcuts/README.md) | Command registry, remappable shortcuts, conflict warnings, recorder, import/export and generated docs | Static and module fixtures pass; Drupal runtime and manual AT NOT_RUN |
| [Lessons learned](LESSONS-LEARNED.md) | Cross-experiment engineering and evidence lessons | Retrospective, 2026-12-09 |

The published demonstrations are under [`reports/experiments/`](../../reports/experiments/).
Component interoperability research lives separately in
[`docs/testing/COMPONENT-REGISTRY.md`](../testing/COMPONENT-REGISTRY.md).
