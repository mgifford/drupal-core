# Drupal Keyboard Access (experimental)

A development-only module for the [Drupal Main Observatory](https://github.com/mgifford/drupal-main-observatory). It prototypes user-controlled keyboard shortcuts, a permission-checked command palette, conflict detection, site-level defaults, portable keymaps and generated documentation for Drupal administration.

It is **not** an official Drupal module, a production recommendation, a security-reviewed release, or a WCAG/ATAG conformance claim. No Drupal 11 or 12 installation has been verified in this session.

## Status

| Area | State |
| --- | --- |
| PHP syntax, pure resolver and shared registry contract | Verified locally |
| Module JavaScript in a synthetic Drupal/once fixture | Verified locally (5 Playwright checks) |
| Static Observatory experiment | Verified locally (16 Playwright checks, axe) |
| Real Drupal install, routes, permissions, Twig, cache, translation | **NOT_RUN** — DDEV/Docker did not respond in this session |
| Supplied PHPUnit unit/functional tests | **NOT_RUN** in a Drupal environment |
| Manual NVDA/JAWS/VoiceOver/Dragon/voice-control checks | **NOT_RUN** |
| Recipe application | **NOT_RUN**; static YAML consistency only |
| Drupal 11/12 compatibility | Declared, not proven |

## What the module does

- **One trusted registry.** `src/Commands.php` is the fixed core registry. `src/CommandRegistry.php` adds accessible links from the **admin menu** and accessible **local actions**. Dynamic entries are route destinations only; no executable code comes from discovery or imported JSON.
- **Stable shared IDs.** The core subset matches the static experiment: `navigation.command_palette`, `help.shortcuts`, `navigation.main_content`, `navigation.search`, `form.first_error`, `form.outline_toggle`, `form.collapse_all`, `form.expand_all`, `navigation.content`, `navigation.modules`, `navigation.permissions`, `preferences.open`, `documentation.open`.
- **Per-user preferences.** Inherit, replace, or disable each binding. A global opt-out retains all overrides. Stored through `user.data`.
- **Site defaults.** `drupal_keyboard_access.settings` supports `site_overrides`; precedence is Drupal default → site → personal. Configure at `/admin/config/user-interface/keyboard-access` with `administer keyboard access`.
- **Portable keymaps.** The preferences form exports and imports schema-versioned JSON. Import is validated, never executed. Unknown IDs are retained but inactive.
- **Conflict handling.** Server-side duplicate rejection and conservative resolution make ambiguous internal bindings inactive. The attributed external catalogue is shown as a warning, not presented as complete.
- **Generated reference.** `/admin/keyboard-access/documentation` is generated from the registry and effective user keymap and is printable with the browser.
- **Safe local actions only.** Palette/help, main landmark, visible search, first visible `aria-invalid` field, first empty image alt field, Form Outline toggle, and expand/collapse of `details` sections. Destructive actions and generic form submission are deliberately absent.
- **Translation.** Static labels/descriptions use `TranslatableMarkup`; dynamic menu and local-action labels reuse Drupal's translated titles. There is no separate translation file.

## Install on a disposable site

Copy the module to `modules/custom/drupal_keyboard_access` (the Observatory checkout uses a root docroot). Confirm the exact Drush command surface first; this repository uses `dr`, not `drush`:

```sh
ddev exec dr list
ddev exec dr ex:install drupal_keyboard_access
ddev exec dr cr
```

Grant **Use experimental keyboard access** only to a test role. Do not grant broad administrative permissions just to test this module. Visit an administrative route; the panel is permission-gated and route-gated. Preferences: `/admin/keyboard-access/preferences`.

Uninstall deletes this module's per-user keymaps:

```sh
ddev exec dr pm:uninstall drupal_keyboard_access
```

Do not run this on a production site. The module changes no Drupal core files.

## Try it

- Open the palette from its visible button or the proposed `Alt+Shift+K` binding. Search "first" or "Extend" (if permitted). Tab/Enter selects; Escape closes and returns focus.
- Open Keyboard help. It lists the same registry with effective bindings.
- In preferences, choose Use inherited default / Customize / Disable. Assign the same combination to another command to see duplicate rejection. Disable all optional shortcuts and confirm the palette and links remain.
- Change a site default at `/admin/config/user-interface/keyboard-access`; a personal override should still win.
- Export a keymap, edit it, and import it. Invalid JSON/schema/bindings must be rejected without replacing the current keymap.

### Proposed default bindings

| Command ID | Default |
| --- | --- |
| `navigation.command_palette` | Alt+Shift+K |
| `help.shortcuts` | Alt+Shift+H |
| `navigation.main_content` | Alt+Shift+M |
| `navigation.search` | Alt+Shift+F |
| `form.first_error` | Alt+Shift+E |
| `form.outline_toggle` | Alt+Shift+O |
| `form.collapse_all` | Alt+Shift+C |
| `form.expand_all` | Alt+Shift+X |

These are **experimental, not recommended safe defaults**. `Alt+Shift` combinations can produce characters on macOS and other layouts and may be intercepted by the OS, browser, extensions or assistive technology. Every shortcut can be remapped or disabled. The runtime ignores editable contexts, open modal dialogs, composition, key repeat, already-handled events, AltGraph and Ctrl+Alt. It does not claim to detect every external interception.

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/Commands.php` | Trusted base registry, defaults, conflict catalogue loader |
| `src/CommandRegistry.php` | Adds accessible admin menu links/local actions; route de-duplication |
| `src/Keymap.php` | Grammar, normalization, resolution and conservative conflict resolution |
| `src/Form/PreferencesForm.php` | Per-user preferences and JSON import/export |
| `src/Form/SiteDefaultsForm.php` | Site-level optional defaults |
| `src/Controller/DocumentationController.php` | Generated printable reference |
| `drupal_keyboard_access.module` | Permission/route-gated page-top panel and cache metadata |
| `js/keyboard-access.js` | Native dialog, filtering, scoped shortcuts and safe local actions |
| `templates/…panel.html.twig` | Server-rendered conventional links and command list |

`hook_page_top()` uses `max-age: 0` with user/route/language contexts as a conservative prototype policy. This avoids cross-user leakage but is not an efficient production caching design. A real implementation needs a lazy builder or verified cacheable metadata/invalidation strategy.

The browser engine is the module's small native handler, not GitHub Hotkey. See [DESIGN.md](docs/DESIGN.md#execution-engine) for the comparison. No CDN or third-party runtime is used.

## Security and limits

- Route access is checked server-side; Drupal still enforces access at the destination.
- Imported JSON cannot supply handlers, routes or code.
- No destructive command and no generic submit shortcut.
- No keystroke logging or transmission.
- The panel is only rendered on admin routes and only for users with the permission.
- Manual assistive-technology testing, real cache testing, AJAX testing and translation QA remain **NOT_RUN**.

Read [design and limitations](docs/DESIGN.md), [testing and evidence](docs/TESTING.md), and [research](docs/RESEARCH.md). The static Observatory experiment is in `reports/experiments/keyboard-shortcuts/`.
