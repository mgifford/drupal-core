# Execution-engine evaluation: native module handler vs GitHub Hotkey

Date: 2026-12-05. This is a design evaluation, not a benchmark. GitHub Hotkey was not installed in a Drupal site.

## Decision

**Retain the module's small native handler for this experimental phase.** Treat GitHub Hotkey as the first candidate for a later declarative-binding layer if the project adopts a build/vendor step and measured tests justify it.

This is not a claim that the native handler is more accessible or more maintainable. It is a scoped decision: the prototype's hard problems are server-side registry/access/preferences/conflict policy, not the keydown event matcher, and adding a second engine now would increase surface area without solving those problems.

## Criteria

| Criterion | Native handler | GitHub Hotkey 4.0.1 | Weight |
| --- | --- | --- | --- |
| Maintainability | ~8.8 KB local JS; every behavior reviewable; Drupal-specific actions | Active, MIT, 0 runtime deps, trusted declarative model; requires vendoring/build and understanding its normalization | Hotkey likely better long-term |
| Interoperability | Uses `event.key`, ignores editable/modal/composition/AltGraph/Ctrl+Alt; no sequences | Supports sequences, `Mod`, aliases, scoped bindings; normalization changed in v4 | Hotkey better if sequences/scopes are needed |
| Accessibility | Must prove AT behavior; conflict UI is Drupal-owned | Explicitly documents remap/disable obligation; also cannot prove AT compatibility | Tie |
| Testing | Module JS fixture + opt-in Drupal tests; no upstream tests | Upstream tests/CI; Drupal integration tests still required | Hotkey slightly better |
| Dependency/install | None | npm package, license file, pinned version, build/vendor decision | Native wins for a no-build Drupal module |
| Permissions/preferences | Drupal-owned | Drupal-owned | Tie |
| Conflict resolution | Implemented server-side with conservative policy | Not provided | Native/Drupal |
| Keymap import | Not provided | Not provided | Native/Drupal |
| Security | No third-party runtime; imported data cannot supply handlers | Trusted library code; still needs supply-chain review | Native until review complete |

## Why not both

Two engines would create ambiguous ownership of `keydown`, duplicate normalization and a split test story. Pick one. The module's server registry, preferences, conflict policy and access checks remain regardless of engine; Hotkey would replace only the browser matching/declaration layer.

## Conditions to revisit

Adopt GitHub Hotkey only if all are true:

1. A pinned, vendored copy is added with license and provenance; no CDN.
2. The module has a build step or a documented vendoring process.
3. Its scoping/`data-hotkey` model can represent the registry without duplicating metadata.
4. A measured comparison covers bundle size, event behavior, editable/CKEditor/IME/AltGraph, sequences (if wanted), focus handling and test maintenance.
5. Real Drupal 11/12 and AT testing are available.
6. The migration preserves conflict detection, per-user preferences and access checks.

Until then, the native handler is the lower-risk experimental choice.

## Native handler limits

- No sequences or function keys; letter/digit grammar only.
- No physical `code` matching; layout behavior must be tested.
- No focus trap implementation beyond native `<dialog>`.
- External conflict detection is catalogue-based and partial.
- Dialog action focus/close behavior has had only synthetic-fixture tests.
- It is not production-hardened or security-reviewed.

## Hotkey attribution

GitHub Hotkey is MIT-licensed and maintained by GitHub. Its README explicitly warns that adding hotkeys can be a drawback and recommends disable/remap. Use and attribution must be reviewed before adoption; no code was copied into this module.
