# Research and attribution

Status checked 2026-12-05. This is a design record, not independent verification. Issue/project status can change.

## Wagtail

Wagtail is the clearest prior art for discoverable, scoped shortcuts in a CMS administration UI. Dhruvi Patel, Thibaud Colas and the Wagtail accessibility community have led this work; this experiment is not a port of Wagtail code.

Implemented (verified from issue/source research):

- `KeyboardController` / `w-kbd` with `mod` and a `global` scope; Mousetrap remains the underlying key map ([#10167](https://github.com/wagtail/wagtail/issues/10167), [#11844](https://github.com/wagtail/wagtail/issues/11844)).
- A grouped “Keyboard shortcuts” help dialog ([#11711](https://github.com/wagtail/wagtail/issues/11711)).
- A warning when shortcuts are disabled, linked to Account settings for 7.2 ([#13475](https://github.com/wagtail/wagtail/issues/13475)).
- A per-user on/off setting; no collision detection or user remapping. A later binding can replace an earlier one, and teardown can unbind other handlers for the same key.
- `?` opens help and `/` focuses search in 7.2; documentation is in the Guide.

**Important limitation:** Wagtail's 7.4 ATAG audit records **A.3.1.5 Customize Keyboard Access (AAA): Fail**, with the proposed action to build a key map/command palette and JSON upload. Do not cite Wagtail as a shipped A.3.1.5 precedent. A.3.1.6 is recorded as Pass. See the [ATAG audit index](https://wagtail.github.io/accessibility/audits/atag/) and [7.4 audit](https://raw.githubusercontent.com/wagtail/accessibility/main/audits/atag/atag_wagtail_7.4.md).

Issue [#12107](https://github.com/wagtail/wagtail/issues/12107) remains open for screen-reader announcements of Markdown shortcuts. Issue [#3949](https://github.com/wagtail/wagtail/issues/3949) closed in 2024 but its roadmap had unchecked items; do not treat closure as delivery of custom keymaps.

## Drupal ecosystem

| Project | Relevance | Status at check |
| --- | --- | --- |
| [EAX](https://www.drupal.org/project/eax) | Closest current command palette; Ctrl/Cmd+K, admin pages/tabs/content, recent/pinned, native dialog; declares `^10.3 || ^11 || ^12` | Active, latest 1.2.0 (2026-12-03); security advisory coverage not claimed |
| [Coffee](https://www.drupal.org/project/coffee) | Long-standing admin palette; Alt+D/Alt+K | Active, 2.0.2 (2026-12-02), `^10.2 || ^11`; no D12 |
| [keyboard_shortcuts](https://www.drupal.org/project/keyboard_shortcuts) | Site-admin configured shortcuts via selectors/redirects | 1.1.3 (2024-04-19), `^8.8 || ^9 || ^10`; no per-user remap |
| [hotkeys_for_save](https://www.drupal.org/project/hotkeys_for_save) | Ctrl/Cmd+S save; warns about browser Save As | 2.0.1 (2023-11-08), minimally maintained |
| [hotkey](https://www.drupal.org/project/hotkey) | HTML `accesskey` in Drupal 5/6 | Unsupported, no security coverage |
| [commandbar](https://www.drupal.org/project/commandbar) | Abandoned D8 toolbar experiment | Unsupported |
| [Admin Toolbar](https://www.drupal.org/project/admin_toolbar) | Admin menu/search, no remap | 3.6.3 (2025-12-30), no D12 stable declaration |

Drupal core issue [#3532392](https://www.drupal.org/project/drupal/issues/3532392) (“Add an API for hotkeys to Drupal core”) is the most relevant current core proposal: central registration, modifier requirement, collision intervention, site override, user override and a discoverable dialog. It is open and needs product-manager review. The historical Toolbar issues [#1800620](https://www.drupal.org/project/toolbar/issues/1800620) and [#1781422](https://www.drupal.org/project/toolbar/issues/1781422) moved to Toolbar contrib; do not treat them as Navigation requirements. Navigation-specific search is [#3567625](https://www.drupal.org/project/drupal/issues/3567625).

Core `accesskey` proposals were repeatedly closed/won't-fix. Do not build on `accesskey`; browser/AT behavior is not implementer-controlled.

## Libraries

| Library | Snapshot | Notes |
| --- | --- | --- |
| [@github/hotkey](https://github.com/github/hotkey) | 4.0.1, 2026-11-30; MIT; zero runtime deps; active | Declarative `data-hotkey`, sequences, `Mod`, scoped bindings; explicit character-key warning; no user keymap/conflict manager |
| [OpenKeyNav](https://github.com/LDubya/OpenKeyNav) | 0.1.230, 2026-07-28; MIT; low adoption | Click/Move modes, structural navigation; opt-in model; not a general keymap layer |
| [Keybindy](https://github.com/keybindyjs/core) | 2.0.2 npm, 2026-09-15; MIT; early | Chords/scopes/cheat sheet; no UI or persisted user preferences; repo/package correspondence unverified |
| [Mousetrap](https://github.com/ccampbell/mousetrap) | 1.6.5, 2020; Apache-2.0 | Dormant; global key map; no remap/conflict UX; Wagtail still uses it |

GitHub Hotkey is the preferred candidate for a future declarative binding layer, not a replacement for Drupal's registry/preferences/permission model. The module retains its small native engine until a measured comparison is possible.

## Interoperability and standards

- [WCAG 2.2 SC 2.1.4 Character Key Shortcuts](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html): no character-only defaults; provide off/remap/scope. The prototype offers remap and global off.
- `aria-keyshortcuts` is an assistive-technology hint, not a conflict-free guarantee; actual AT support varies.
- [WebAIM accesskey](https://webaim.org/techniques/keyboard/accesskey): conflicts often resolve in the screen reader's favor; behavior varies by browser/OS.
- Native `<dialog>` with `showModal()` supplies inertness/focus containment; test focus return and Escape.
- SCO 2.1.2 (No Keyboard Trap) is satisfied only if modal exit works; test, do not infer.
- No automated check establishes ATAG A.3.1.5/A.3.1.6 or WCAG conformance.

## Open questions

1. Should core own a keymap registry, or should a contrib module provide it and core only expose Navigation/menu/action metadata?
2. How should Drupal expose per-context scopes without modules reimplementing conflict logic?
3. Can a shared keymap format be developed with Wagtail and other CMS projects?
4. Which defaults, if any, survive cross-browser/AT/locale testing?
5. How can preferences be exported/imported without creating a false sense of portability across Drupal versions?
