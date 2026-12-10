# Proposal: occurrence-level media accessibility decisions

Status: **draft for discussion**, 2026-12-05. Independent Observatory
experiment, not an accepted Drupal change.

## Problem

A reusable media asset can be informative in one article, decorative in
another and the only name of a link in a third. Shared asset metadata cannot be
correct for every placement. A single empty field cannot distinguish "not
reviewed", "intentionally empty" and "no decision recorded".

## What Drupal already has

- Per-occurrence alternative text in CKEditor's drupalImage and drupalMedia
  dialogs, including explicit decorative controls (#3222757 and #3313616 are
  closed fixed).
- Element-level alternative text fields on image fields and media references.
- Revisionable content and a media entity with shared metadata.

## What is still open

- A consistent per-reference override model outside CKEditor
  ([#3023807](https://www.drupal.org/project/drupal/issues/3023807)).
- One data model for Media Library fields, Paragraphs, Layout Builder, Canvas
  and Views.
- Legacy migration that preserves unknown historical intent.
- Validation policy that does not block unrelated edits.

## Proposed conceptual model

An occurrence record carries:

- `media_id` and `usage_id`;
- `context` (purpose and, optionally, a content language);
- `alternative.mode`: `review`, `contextual` or `decorative`;
- `alternative.text`, `review_status`, `language`;
- optional notes and a reference to the shared asset's default.

Rules:

1. `decorative` renders `alt=""` only after an explicit author decision.
2. `review` renders no publishable image markup; it is not converted to
   decorative.
3. A functional image cannot be decorative when it is the only link content.
4. Shared asset changes never overwrite reviewed occurrences.
5. A populated text field is not proof that the text is meaningful.
6. Existing content is preserved; unknown intent is flagged, not rewritten.

This is a conceptual model, not a claim about Drupal's entity schema.

## Questions for maintainers

- Where should the occurrence record live: reference field, media entity
  revision, or a usage entity?
- How should existing CKEditor alternative text and a generalized override
  share storage without duplication?
- How should translations map to occurrence records?
- Which legacy policy should be the default, and who opts into blocking?
- How should Views expose repeated images where the linked title already
  provides the name?

## Evidence needed

- A real Drupal implementation on a disposable site.
- Tests with CKEditor drupalImage and drupalMedia, Media Library fields,
  Paragraphs and Layout Builder.
- Manual NVDA, VoiceOver and speech-recognition testing.
- A migration trial on a copy of a real database.
- A decision on whether this belongs in core, contrib or a media subsystem.
