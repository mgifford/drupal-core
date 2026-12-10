# DRAFT — Drupal.org documentation: Keyboard access (experimental)

**Status: draft only. Do not submit without review and approval.** This is not official Drupal documentation.

## Page title

Keyboard access in Drupal administration (experimental)

## Overview

Drupal administration includes conventional links, buttons and form controls. This experimental module adds optional keyboard shortcuts, a command palette, per-user preferences and generated documentation. Shortcuts are an additional route, never the only route.

The module is a development sample. It is not production-ready and has not been verified on Drupal 11/12 or with assistive technology in this project.

## Requirements

- Drupal 11 or 12 (declared, not yet verified).
- The module installed in `modules/custom/drupal_keyboard_access`.
- A test role with **Use experimental keyboard access**.
- Site-level defaults require **Administer experimental keyboard access**.

## Install

Back up/snapshot a disposable site first. Confirm the Drush command surface; this repository uses `dr`.

```sh
ddev exec dr ex:install drupal_keyboard_access
ddev exec dr cr
```

Visit an administrative page. The panel appears above the content for permitted users. Do not grant broad administrative permissions just to test it.

## Preferences

Go to **Admin → Keyboard access → Preferences** (`/admin/keyboard-access/preferences`).

For each command choose:

- **Use inherited default** — the site or Drupal default applies.
- **Customize** — enter a personal binding such as `Alt+Shift+J`.
- **Disable** — keep the command available through its button/palette entry but remove the keyboard binding.

Turn off **Enable optional keyboard shortcuts** to disable all optional bindings without deleting preferences. **Restore defaults** removes personal overrides.

Binding grammar: one or more of `Control`/`Ctrl`, `Alt`, `Shift`, `Meta` plus one ASCII letter or digit; at least one non-Shift modifier. `Control+Alt` is rejected. Character-only, sequence and function-key bindings are not supported in this prototype.

## Site defaults

**Admin → Configuration → User interface → Keyboard access** lets an administrator set example site-level overrides as JSON:

```json
{
  "help.shortcuts": "Alt+Shift+V",
  "form.outline_toggle": null
}
```

`null` disables the optional site default. A personal override still wins. Unknown IDs are retained but inactive.

## Generated reference

**Admin → Keyboard access → Documentation** shows the effective keymap and can be printed with the browser. It is generated from the command registry; do not maintain a second table by hand.

## Commands and safety

The module includes palette/help, main landmark, search, first visible validation error, first empty image alt field, form outline toggle, and collapse/expand of form `details` sections. It deliberately does **not** provide generic preview, draft-save or destructive shortcuts. Those need entity/form-specific integration and testing so validation, confirmation and unsaved-change protection are not bypassed.

## Conflicts and limitations

`Alt+Shift` combinations can produce characters on macOS and some layouts and may be intercepted by the OS, browser, extensions, screen readers or voice-control software. Every shortcut can be remapped or disabled. The module warns about a partial, attributed external-conflict catalogue but cannot enumerate every environment.

Do not claim that a shortcut works with all assistive technology. Test with your own browser, OS, AT, keyboard layout and user configuration.

## Uninstall

```sh
ddev exec dr pm:uninstall drupal_keyboard_access
```

Uninstall deletes this module’s per-user keymap data. Remove the module directory and rebuild caches. Do not run on production.

## Feedback

This is an experiment. Report which defaults, conflicts, translations or form actions fail, with exact browser/OS/AT versions and steps. Do not submit this draft or the module for production use without the project maintainer’s review.

**[Space for your introduction and evidence links.]**
