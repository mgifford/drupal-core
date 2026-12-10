# Technical proposal — personalized keyboard access for Drupal

Draft for discussion. **Not submitted.** No core changes were made.

## Problem

Drupal administration has useful keyboard support, but no coherent, user-controlled command layer. Modules add their own keydown handlers or `accesskey` attributes; palette/search efforts overlap; users cannot reliably discover, remap, disable, export or document shortcuts; and conflicts are resolved by the browser/OS/AT or by last-writer-wins.

WCAG 2.2 SC 2.1.4 requires character-key shortcuts to be disableable, remappable or active only on focus. ATAG A.3.1.5 (AAA) asks authoring tools to let authors customize keyboard access; Wagtail's 7.4 audit still records this as a failure. A Drupal implementation should exceed the minimum: useful defaults, personal control, discoverability and generated documentation.

## Goals

1. One machine-readable command registry with stable IDs and translatable labels/descriptions.
2. Explicit scopes and availability checks.
3. Per-user inherit/replace/disable, global opt-out, site defaults.
4. Conflict detection that never silently chooses a winner.
5. Portable, schema-validated keymap import/export; no executable imported data.
6. Generated help, contextual documentation and printable personal references.
7. Safe integration with Navigation, menu links, local actions, Form API details/validation and existing access checks.
8. No bypass of permissions, validation, confirmation or unsaved-change protection.

## Non-goals

- A universal “Ctrl+S saves anything” shortcut.
- Destructive commands without normal confirmation.
- Replacing conventional controls or the command palette with shortcuts.
- Claiming a key combination is globally conflict-free.
- Reimplementing EAX/Coffee purely to have a palette.
- Shipping core code before runtime/AT evidence.

## Options

### A. Core API + core UI

Core owns registry, preferences, keymap, conflict policy and palette/help UI. Maximum consistency, but high product/design/security cost and a long release cycle.

### B. Core API + contrib UI (recommended)

Core provides:
- command metadata/registration API;
- keymap schema/validation/normalization;
- per-user preference storage API and site-default config schema;
- conflict reporting policy;
- Navigation/menu/local-action integration points;
- `aria-keyshortcuts`/help metadata helpers.

Contrib provides:
- palette/help/recorder UI;
- site policy UI;
- import/export UX;
- experimental defaults and documentation.

This follows Drupal's pattern for experimental UI and lets #3532392 mature without blocking useful contrib work.

### C. Contrib-only

Lowest core risk, fastest iteration, but modules continue to invent incompatible registries and Drupal cannot guarantee consistent Navigation/Forms behavior. Acceptable as a first step only if the registry contract is public and tested across at least two implementations.

## Recommended sequence

1. **Prototype in contrib** (this module/static experiment), documenting the contract and failures.
2. **Publish the shared contract** (`commands.json`-style metadata, keymap schema, precedence, conflict semantics) for review.
3. **Engage #3532392** and Navigation/form/accessibility maintainers; avoid duplicate issues.
4. **Add a core API** only after Drupal 11/12 runtime, cache, translation and AT evidence.
5. **Keep palette/recorder/preferences UI contrib** until the interaction pattern is stable.
6. **Converge with EAX/Coffee** where possible rather than shipping a competing palette.

## Registry sketch

```php
$registry->addCommand('navigation.content', [
  'label' => t('Content'),
  'description' => t('Find and manage content.'),
  'scope' => 'administration',
  'route' => 'system.admin_content',
  'default' => NULL,
  'access' => 'access content overview',
]);
```

No handler string in imported JSON. Local actions are allowlisted; routes/access are resolved by Drupal.

## Keymap sketch

```json
{
  "schema_version": 1,
  "enabled": true,
  "overrides": {
    "navigation.command_palette": "Alt+Shift+J",
    "form.outline_toggle": null,
    "unknown.command": "Alt+Shift+Q"
  }
}
```

Precedence: core default → site → user. Missing = inherit; string = replace; null = disable. Unknown IDs retained but inactive. Grammar: Control/Alt/Meta/Shift + one ASCII letter/digit, at least one non-Shift modifier, no Ctrl+Alt/AltGraph, no sequences/function keys/character-only defaults. Normalize aliases; reject invalid input atomically.

## Conflict policy

- Detect duplicate normalized bindings within overlapping scopes.
- Do not execute ambiguous bindings; report them.
- A unique personal override may beat a colliding inherited default; otherwise both inactive.
- Site/admin UI shows conflicts with resolution actions.
- External conflicts are attributed warnings, never a completeness claim.

## Accessibility requirements

- Every command has a conventional control and palette entry.
- Shortcuts are optional and remappable/disableable; no character-only defaults.
- Editable fields, composition, key repeat, modal dialogs, AltGraph and Ctrl+Alt are guarded.
- Dialog: native modal, Escape, focus in/out, return to invoker.
- Help/docs generated from registry; printable; translated.
- Test with NVDA/JAWS/VoiceOver, Dragon/Voice Control, zoom, forced colors, RTL, IME and non-US layouts. Automated checks are not conformance.

## Open questions

1. Core API vs contrib-only; where is the durable boundary?
2. How should command scope be represented so modules do not reimplement conflict logic?
3. Should core own per-user keymap storage or a generic user-preference API?
4. How can Drupal and Wagtail share a keymap/command contract?
5. Which defaults survive real AT/locale testing? Are `Alt+Shift` defaults defensible at all?
6. How should site policy override, and how are removed/changed defaults migrated?
7. How do we avoid duplicating EAX/Coffee while still advancing per-user control?

## Evidence needed before adoption

- Drupal 11/12 install, route, Twig, cache, translation, uninstall.
- PHPUnit/Functional/FunctionalJavascript and Playwright.
- Two-user cache isolation.
- Manual AT and keyboard matrix.
- Performance/caching strategy.
- Recipe applicability and removal.
- Security review of import/export and permission boundaries.

## AI disclosure

Draft prepared with generative AI assistance for research synthesis, code, tests and documentation. AI output is not independent verification. Add the contributor's own introduction, review statement, testing evidence and disclosure before any submission.

**[Space for your introduction and any disclosure required by the destination community.]**
