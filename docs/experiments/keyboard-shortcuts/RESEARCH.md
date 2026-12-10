# Research record — personalized keyboard access

Checked 2026-12-05. Primary sources were used; issue/project statuses can change. This is not independent verification of another project's claims.

## Why this experiment exists

Wagtail has shown that a CMS can ship scoped keyboard commands, a discovery dialog and a user opt-out. Its 7.4 ATAG audit still records **A.3.1.5 Customize Keyboard Access as Fail** because commands cannot be remapped. Drupal has several shortcut modules and a live core API proposal, but no coherent per-user keymap shared by Navigation, forms, help and documentation. This experiment tests that missing layer in isolation.

## Wagtail

| Issue | Status | Relevance |
| --- | --- | --- |
| [#10167](https://github.com/wagtail/wagtail/issues/10167) | Closed completed, 2024-04-07 | Introduced `KeyboardController`/`w-kbd`; Mousetrap remains underneath |
| [#11844](https://github.com/wagtail/wagtail/issues/11844) | Closed completed, 2024-04-17 | Adds `scope="global"` so shortcuts can fire while an input is focused |
| [#11711](https://github.com/wagtail/wagtail/issues/11711) | Closed completed, 2024-03-16 | Grouped keyboard shortcuts help dialog |
| [#13475](https://github.com/wagtail/wagtail/issues/13475) | Closed completed, 2025-10-20 | Warns when shortcuts are disabled and links to Account settings (7.2) |
| [#12107](https://github.com/wagtail/wagtail/issues/12107) | Open, accessibility bug | Screen readers mis-announce Markdown rich-text shortcuts |
| [#3949](https://github.com/wagtail/wagtail/issues/3949) | Closed 2024-06-14 | Umbrella roadmap; unchecked items mean closure is not full delivery |

Wagtail has a per-user on/off setting; no collision detection and no user remapping. Bindings are declared on elements and can opt into global scope. `?` opens help and `/` focuses search in 7.2. Teardown can unbind other handlers for the same key. The ATAG 7.4 audit records A.3.1.5 **Fail** and A.3.1.6 **Pass**; see [audit index](https://wagtail.github.io/accessibility/audits/atag/) and [7.4 audit](https://raw.githubusercontent.com/wagtail/accessibility/main/audits/atag/atag_wagtail_7.4.md).

**Design lesson:** copy the scoped declaration, discovery and opt-out discipline; do not claim Wagtail solved customization.

## Drupal projects

| Project | Latest at check | Drupal 12? | What it does |
| --- | --- | --- | --- |
| [EAX](https://www.drupal.org/project/eax) | 1.2.0, 2026-12-03 | Yes (`^10.3 || ^11 || ^12`) | Ctrl/Cmd+K palette, admin pages/tabs/content/recent/pinned; native dialog; no per-user remap |
| [Coffee](https://www.drupal.org/project/coffee) | 2.0.2, 2026-12-02 | No (`^10.2 || ^11`) | Long-standing admin palette; no remap |
| [keyboard_shortcuts](https://www.drupal.org/project/keyboard_shortcuts) | 1.1.3, 2024-04-19 | No | Site-admin configured selectors/redirects; no per-user keymap |
| [hotkeys_for_save](https://www.drupal.org/project/hotkeys_for_save) | 2.0.1, 2023-11-08 | Legacy `>=8` | Ctrl/Cmd+S save; browser Save As conflict; no preferences |
| [hotkey](https://www.drupal.org/project/hotkey) | 6.x-2.5, 2011 | No | HTML accesskey; unsupported, no security coverage |
| [commandbar](https://www.drupal.org/project/commandbar) | dev 2013 | No | Abandoned D8 experiment |
| [Admin Toolbar](https://www.drupal.org/project/admin_toolbar) | 3.6.3, 2025-12-30 | No stable D12 | Admin menu/search; no remap |

Core:

- [#3532392](https://www.drupal.org/project/drupal/issues/3532392) — open proposal for a hotkey API: central registration, modifier requirement, collision intervention, site override, per-user override, discoverable dialog. This is the closest current core effort.
- [#3567625](https://www.drupal.org/project/drupal/issues/3567625) — Navigation quick search; Needs work.
- [#1800620](https://www.drupal.org/project/toolbar/issues/1800620) and [#1781422](https://www.drupal.org/project/toolbar/issues/1781422) — historical Toolbar issues moved to Toolbar contrib; not evidence about Navigation.
- Accesskey proposals (#8352, #23628, #204877) are closed/won't-fix. Do not build on `accesskey`.

**Design lesson:** Drupal already has palette prior art (EAX) and an open API proposal. The experiment should not propose a competing end-user feature without explaining the gap: **per-user keymaps + conflict resolution + generated documentation**, not “a command palette” alone.

## Libraries

| | GitHub Hotkey | Mousetrap | Keybindy | OpenKeyNav |
| --- | --- | --- | --- | --- |
| Latest | 4.0.1 (2026-11-30) | 1.6.5 (2020) | 2.0.2 npm (2026-09-15) | 0.1.230 (2026-07-28) |
| Maintenance | Active | Dormant | Early | Low adoption |
| License | MIT | Apache-2.0 | MIT | MIT |
| Runtime deps | None | None | None | None |
| Model | Declarative `data-hotkey`, sequences, scopes | Imperative bind, global plugin | Chords/sequences/scopes/cheat sheet | Click/Move modes, structural navigation |
| User remap/conflicts | No | No | No UI/persistence | No |
| Accessibility note | Explicit remap/disable warning | None | Metadata only | Opt-in, documented modes |

GitHub Hotkey is the preferred future declarative layer: maintained, MIT, zero runtime dependencies, scoped bindings, explicit character-key warning. It still leaves Drupal responsible for permissions, preferences, conflict policy, storage and access checks. See [MODULE-EVALUATION.md](MODULE-EVALUATION.md).

## Standards and interoperability

- WCAG 2.2 SC 2.1.4: character-only shortcuts need off/remap/scope. This experiment has no character-only defaults and offers remap + global off.
- `aria-keyshortcuts` is a hint; support and announcement vary.
- Native `<dialog>` + `showModal()` supplies modal/inert behavior; focus return and Escape still need testing.
- Screen-reader virtual cursors and OS/AT modifiers can consume events before JavaScript. A page cannot reliably detect this.
- `accesskey` behavior is browser/AT-dependent; conflicts often resolve in the screen reader's favor.
- External conflict catalogues are necessarily partial. Warnings are not guarantees.

## Sources

- Wagtail issues and [KeyboardController.ts](https://github.com/wagtail/wagtail/blob/main/client/src/controllers/KeyboardController.ts)
- [Wagtail accessibility features](https://guide.wagtail.org/en/concepts/accessibility-features/), [account settings](https://guide.wagtail.org/en/reference/account-settings/), [7.1](https://guide.wagtail.org/en/releases/new-in-wagtail-7-1/), [7.2](https://docs.wagtail.org/en/stable/releases/7.2.html)
- Drupal project pages and issue links above
- [GitHub Hotkey](https://github.com/github/hotkey), [Hotkey Mapper](https://github.github.io/hotkey/hotkey_mapper.html), [OpenKeyNav](https://openkeynav.com/), [Keybindy](https://github.com/keybindyjs/core), [Mousetrap](https://github.com/ccampbell/mousetrap)
- [ATAG 2.0](https://www.w3.org/TR/ATAG20/), [WCAG 2.1.4](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html), [WebAIM accesskey](https://webaim.org/techniques/keyboard/accesskey)
