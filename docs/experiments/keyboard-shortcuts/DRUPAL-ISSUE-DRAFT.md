# DRAFT — Drupal issue: user-configurable keyboard command registry

**Status: draft only. Do not submit without review and approval.**

## Title

Add a shared command/keymap API for user-configurable administrative keyboard shortcuts

## Summary

Drupal lacks a coherent, per-user keyboard command layer. Administrative shortcuts are implemented by individual modules, `accesskey`, or hard-coded handlers; users cannot discover, remap, disable, export or document them consistently; conflicts are not detected. This issue proposes a shared command registry and keymap contract, beginning with metadata/schema and later UI, so Navigation, menu links, local actions and forms can expose commands once.

This is adjacent to #3532392 (hotkey API) and should be coordinated with it rather than opening a competing effort. It also needs to account for EAX/Coffee palette prior art.

## Motivation

- WCAG 2.2 SC 2.1.4: character-key shortcuts need off/remap/focus-only options.
- ATAG A.3.1.5 (AAA): authoring tools should let authors customize keyboard access. Wagtail's 7.4 audit still records this as a failure; there is room for shared progress.
- Users with motor, vision, cognitive and voice-input needs have different conflicts and preferences.
- Without a registry, help/documentation drift and modules silently overwrite key handlers.
- Site builders need a policy layer, but the person using the site must be able to override it.

## Proposed scope (discussion)

1. Machine-readable command metadata: stable ID, translatable label/description, scope, default binding, route/action, access metadata.
2. Keymap schema + server-side normalization/validation (no executable payload).
3. Precedence: Drupal default → site → user. Missing inherits; string replaces; null disables.
4. Conflict reporting without silent last-writer-wins.
5. Per-user storage and global opt-out; site default config.
6. Generated help/documentation metadata.
7. Navigation/menu/local-action and Form API integration points.

Palette, recorder, import/export UX and experimental defaults can remain in contrib initially.

## Non-goals

- Generic form-submit or destructive shortcuts.
- Bypassing permissions, validation, confirmation or unsaved-change protection.
- Shipping `accesskey` as the mechanism.
- Claiming any default is universally conflict-free.
- Duplicating EAX/Coffee without a migration/compatibility story.

## User stories

- As a keyboard user, I can find every command’s effective key and a conventional control.
- As a person with a conflicting AT/browser binding, I can remap or disable it and keep the command.
- As a site builder, I can set a safe default or disable an optional shortcut for the site.
- As a user, I can export/import a portable keymap and print a reference.
- As a module developer, I register a command once and do not invent a keydown handler.

## Open questions

1. Is a core API justified now, or should the contract incubate in contrib?
2. What belongs in core vs a contrib palette/keymap UI?
3. How are scopes modeled so modules do not reimplement conflict policy?
4. Should this reuse/extend EAX’s command model?
5. How are changed/removed defaults migrated without losing or silently changing user overrides?
6. What is the minimum evidence (Drupal 11/12, cache, AT, translation) before core adoption?
7. How can Drupal and Wagtail share a command/keymap contract?

## Prior art

- Drupal #3532392 (hotkey API), EAX, Coffee, keyboard_shortcuts, hotkeys_for_save.
- Wagtail `KeyboardController`, help dialog, global opt-out, ATAG 7.4 A.3.1.5 Fail.
- GitHub Hotkey, Mousetrap, Keybindy, OpenKeyNav.

## Accessibility and testing

- No character-only defaults; remap/disable and global off.
- Guard editable fields, composition, repeat, AltGraph/Ctrl+Alt and modal dialogs.
- Native dialog/focus return; generated help/docs.
- Automated: unit/keymap, functional permissions/user isolation/cache, Playwright palette/help/recorder.
- Manual: NVDA/Firefox, JAWS/Edge, VoiceOver/Safari, Dragon/Voice Control, non-US layouts, IME, zoom, forced colors, RTL.

## AI disclosure

Draft prepared with generative AI assistance; not independently verified. Add contributor introduction/review/testing and required disclosure before submission.

**[Space for your introduction and links to evidence.]**
