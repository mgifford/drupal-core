# Compatibility and interoperability

Status: **partial static evidence; no real Drupal/AT verification**. This document records what is known, assumed and untested.

## Browser/runtime

| Area | Evidence |
| --- | --- |
| Chromium (Playwright headless) | Tested: pale, preferences, tester, docs, axe, no-JS, 320 px |
| Firefox/Safari/Edge | NOT_RUN |
| Native `<dialog>`/`showModal` | Used; Chromium tested; other browsers untested |
| `event.key` + `getModifierState` | Used; no physical-code matching; layout behavior untested |
| `localStorage` (static) | Tested in Chromium; private mode/quota errors handled with status |
| Drupal `user.data` (module) | Code path reviewed, not executed |
| Dynamic page cache/internal cache | NOT_RUN; module uses `max-age: 0` conservatively |
| AJAX/CKEditor/autocomplete | NOT_RUN |

## Keyboard grammar

- One or more `Control`/`Ctrl`/`Cmd`/`Command`, `Alt`/`Option`, `Shift`, `Meta` plus one ASCII letter/digit.
- At least one of Control/Alt/Meta; no Shift-only, no character-only, no sequences, no function keys, no physical codes.
- `Control+Alt` is rejected because of AltGraph.
- Static canonical spelling: `Ctrl`; module: `Control`. Both accept aliases; portability tests cover shared defaults but not every alias.
- `altKey` + `shiftKey` letters can produce characters on macOS/international layouts. The runtime ignores editable contexts, but cannot prevent another application/browser layer from acting first.

## External conflicts

The catalogue is partial and attributed. It includes macOS Option+Shift assumptions, AltGraph, Firefox Ctrl+Shift+K, Windows Alt+F4, macOS Cmd+Tab, VoiceOver, NVDA, JAWS virtual cursor, CKEditor Alt+F10/F11, and browser Alt menus. Warnings are shown in preferences/help/palette.

**No catalogue can enumerate** browser versions, extensions, OS, keyboard layouts, IME, AT configuration, remote desktop, or user-assigned shortcuts. A missing warning is not proof of safety; a warning is not proof of failure.

## Drupal versions

`core_version_requirement: ^11 || ^12` is a declaration, not proof. No Drupal 11 or 12 site was installed. Route/service/Twig/config-schema compatibility is **unverified**. Drupal 12 moves Toolbar and Shortcut toward contrib; this module does not depend on them. Navigation integration is limited to admin menu/local-action discovery, not a claim of Navigation-specific integration.

## Prior art status (2026-12-05)

- Wagtail: scoped shortcuts, help dialog, global on/off; no user remap; ATAG 7.4 A.3.1.5 **Fail**.
- EAX: D12-declared palette; no per-user remap/keymap.
- Coffee/Keyboard Shortcuts/Hotkeys for Save: no complete per-user preference model; versions do not all declare D12.
- Drupal core #3532392 is the relevant open hotkey API proposal.
- GitHub Hotkey/Mousetrap manage bindings, not Drupal permissions/preferences/conflicts.

## Compatibility claims not made

No claim of WCAG/ATAG conformance, cross-browser compatibility, screen-reader compatibility, Drupal 11/12 install success, cache correctness, or recipe success.
