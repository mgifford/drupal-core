# Contextual alternative text: research and status

Checked 2026-12-05. This is a status review, not a code audit of every project.
Issue states come from GitHub or the drupal.org API. A "fixed" issue means the
maintainers closed it; it does not mean this experiment reproduced the fix.

## Wagtail

| Item | Status | What it establishes |
| --- | --- | --- |
| [RFC 97: Alt Text Capabilities](https://github.com/wagtail/rfcs/blob/main/text/097-alt-text-capabilities.md) | **Merged** 2024-08-09 | Separates reusable asset descriptions from contextual alternatives; supports decorative and informative uses. |
| [ImageBlock implementation](https://github.com/wagtail/wagtail/blob/main/wagtail/images/blocks.py) | Current source | Structured image blocks carry contextual alt and decorative state. |
| [Accessibility considerations](https://docs.wagtail.org/en/stable/advanced_topics/accessibility_considerations.html) | Current documentation | Guidance on alt text, decorative images and authoring responsibilities. |
| [ATAG evaluations](https://wagtail.github.io/accessibility/audits/atag/) | Published audit | Authoring-tool accessibility evidence; not re-run here. |
| [Issue #12596: migrating from ImageChooserBlock to ImageBlock](https://github.com/wagtail/wagtail/issues/12596) | **Closed completed** 2025-01-20 | Migration forced a decision on every image; sites needed a path to reuse existing alt text and avoid unrelated-edit remediation. |
| [Alt text benchmark](https://github.com/thibaudcolas/alt-text-benchmark) | Reference project | Benchmarking approach; not run here. |

The migration lesson is a design requirement for Drupal: preserve existing
content, distinguish unknown historical intent from an explicit decision, and
do not make unrelated edits trigger mass remediation.

## Drupal

| Item | Status on 2026-12-05 | Implication |
| --- | --- | --- |
| [#3222757 [drupalImage] Make image alt text required or strongly encouraged](https://www.drupal.org/project/drupal/issues/3222757) | **Closed (fixed)** | Drupal's CKEditor image plugin already prompts for alternative text and supports an explicit decorative toggle. |
| [#3313616 [drupalMedia] Ability to mark image media as "decorative"](https://www.drupal.org/project/drupal/issues/3313616) | **Closed (fixed)** | The drupalMedia plugin also has a decorative toggle alongside its alternative-text override. |
| [#3023807 Override media fields from the reference field](https://www.drupal.org/project/drupal/issues/3023807) | **Active**, version `main` | Per-reference overrides outside CKEditor are still being designed. This is the open gap the experiment addresses. |
| [Media Reference Override](https://www.drupal.org/project/media_reference_override) | Project exists | Candidate contributed implementation; not installed or evaluated for Drupal 12 here. |
| [Decorative Image Widget](https://www.drupal.org/project/decorative_image_widget) | Project exists | Candidate for image-field decorative intent; not installed or evaluated here. |

The prototype therefore distinguishes:

- **Existing Drupal capability:** per-occurrence alternative text and a
  decorative toggle inside the CKEditor image dialogs.
- **Proposed capability:** a consistent occurrence decision for media
  reference fields, Paragraphs, Layout Builder, Canvas and other placements.

It does not claim that Drupal currently lacks contextual alternative text in
CKEditor.

## CKEditor upstream

| Item | Status | Relevance |
| --- | --- | --- |
| [#20289 Contextual alternative text and explicit decorative images](https://github.com/ckeditor/ckeditor5/issues/20289) | **Open / Backlog** | Proposes extending the existing TextAlternativeFormView with contextual and decorative states, and learning from Wagtail and Drupal. |
| [#13844 Implement best practices from A11yFirst](https://github.com/ckeditor/ckeditor5/issues/13844) | **Open** | Broader authoring-tool accessibility work, including decorative, informative and complex images. |
| [#8115 Images with no text alternative should still have alt=""](https://github.com/ckeditor/ckeditor5/issues/8115) | **Open** | Missing and intentionally empty alternatives need to be distinguishable. |

The prototype does not depend on these upstream changes. Its data model is
deliberately host-application-owned; CKEditor is one consumer.

## Checker precedents

Wagtail's content checks, Editoria11y, Sa11y and Open Scans were reviewed as
priors for separating deterministic failures from heuristic warnings and human
review. This experiment does not introduce a new scanning engine. Its checker
is a demonstrative classifier for the prototype's own data, not a general
accessibility scanner.

## What was not verified

- No Wagtail, Drupal or CKEditor runtime was installed or executed for this
  research.
- The current behaviour of Media Reference Override and Decorative Image
  Widget on Drupal 12 was not tested.
- The ATAG audit and alt text benchmark were not reproduced.
- The status of CKEditor's internal `TextAlternativeFormView` implementation
  was not inspected beyond the public issue states.
- Issue comments, merge requests and security advisory coverage were not
  exhaustively read.
- No claim is made that the closed Drupal issues cover every CKEditor media
  path or every administrative theme.
