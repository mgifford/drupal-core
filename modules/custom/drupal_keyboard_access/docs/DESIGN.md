# Design, security and extension guide

## Goals

1. Useful, documented defaults without claiming universal safety.
2. User control: replace, disable, globally opt out, restore.
3. Discoverability and a conventional control for every command.
4. No permissions, validation, confirmation or unsaved-change bypass.
5. One registry used by preferences, palette, help, documentation and tests.

## Command contract

A command has:

- stable machine ID;
- translatable label and description;
- optional trusted action (allowlisted browser behaviour);
- optional route and route parameters;
- explicit scope;
- optional default binding;
- no executable payload in imported data.

The core IDs are shared with `reports/experiments/keyboard-shortcuts/commands.json`. `tests/keymap-contract.php` checks the shared IDs, defaults and conflict catalogue.

`CommandRegistry` merges the fixed registry with:

- accessible links in the **admin** menu;
- accessible local actions.

Dynamic commands are route destinations only. URLs are access-checked before exposure. Duplicate routes are skipped. Missing route parameters and unknown routes are omitted rather than allowed to fail the page. The registry is request/user-specific and the panel is not cached cross-user.

## Scopes

The module declares `administration` and `form` scopes. The current resolver is deliberately conservative: it treats scopes as overlapping for unsafe ambiguity. It does **not** yet implement the richer context model in the static experiment (for example, “palette unavailable while a modal is open” is enforced in the browser, not in a server-side scope resolver). Do not claim per-context conflict resolution beyond what is tested.

## Resolution and persistence

Precedence:

1. Drupal default.
2. Site override (`site_overrides` in `drupal_keyboard_access.settings`).
3. Personal override in `user.data` key `keymap`.

Semantics:

- absent personal entry → inherit site/default;
- string → personal replacement;
- `null` → disable the keyboard binding;
- global `enabled: false` → no optional shortcut executes, but overrides are retained.

`Keymap::resolve()` normalizes the candidate and finds duplicate bindings. A unique personal override beats a colliding inherited default; otherwise colliding bindings are made inactive with `conflict: true`. The preferences form rejects a save containing duplicates while shortcuts are enabled. This is conservative and intentionally does not silently pick a winner.

The preferred grammar is one or more Control/Alt/Meta/Shift modifiers plus one ASCII letter or digit, with at least one of Control/Alt/Meta. Control+Alt is rejected because of AltGraph. `Ctrl`, `Cmd`, `Command` and `Option` are accepted aliases. There are no sequences, function keys, character-only bindings or physical `code` matching. Event matching in the browser uses `event.key`.

## Import/export

Personal keymaps use schema version 1:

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

The preferences form exports the current personal keymap and accepts a pasted keymap. Import validates the object shape, every binding and known grammar. Unknown command IDs are retained but inactive. Invalid input leaves the existing keymap unchanged. Imported data never supplies a handler, route or JavaScript.

The static experiment's `keymap.schema.json` documents the same format. The two implementations accept the same command-ID shape and letter/digit grammar; canonical modifier spelling differs (`Control` in the module, `Ctrl` in the static page), and both accept the aliases.

## Execution engine

The module uses a small native handler instead of `@github/hotkey` for this stage.

| Criterion | Native module handler | GitHub Hotkey |
| --- | --- | --- |
| Dependency/install | None | npm package; build/vendor step |
| Registration model | Server-owned registry + allowlisted actions | Declarative `data-hotkey` attributes |
| Scoping | Module-specific editable/modal/composition guards | `data-hotkey-scope`, input suppression |
| User preferences/conflicts | Drupal-owned | Not managed by the library |
| Testability | Server registry + Playwright fixture | Declarative markup easier to inspect |
| Maintenance risk | Small local code to review | Active upstream, zero runtime deps, MIT |
| Accessibility | Must be proven; no library can prove AT compatibility | Explicitly documents remap/disable obligation |

Hotkey remains the first candidate if the module adopts declarative per-element bindings and a build step. It does **not** solve conflict detection, per-user keymaps, site policy or Drupal access checks, so those would remain Drupal responsibilities either way. The native engine is retained because the prototype needs server-side registry/access integration and no additional dependency before measured evaluation. This is a provisional decision, not a rejection of Hotkey.

## Safe commands

Implemented local actions:

- open palette/help;
- focus main landmark;
- focus first visible search field;
- focus first visible `[aria-invalid="true"]` control;
- focus first visible empty image alt field;
- toggle the Form Outline (`nav.form-outline` / `[data-form-outline]`);
- collapse/expand `details` in the current form.

Not implemented:

- generic preview;
- generic “save draft”;
- any generic submit/click of a primary button;
- destructive actions.

Preview and draft saving differ by entity/form and may interact with validation, confirmation, autosave and unsaved-change protection. A safe implementation must integrate with the specific form's existing API and be tested per bundle; a global shortcut that clicks an arbitrary submit button is prohibited.

## Cache and page placement

`hook_page_top()` currently uses `max-age: 0`, with `user`, `route` and `languages:language_interface` contexts. This is safe-by-avoidance, not efficient. A production design should use a lazy builder or a cacheable block with verified per-user metadata, and test reverse-proxy/browser caching. Nothing here claims cache isolation is proven.

The page-top panel is a **prototype placement**, not a proposal to ship a permanent panel. A real integration should use Navigation, the user account page and a contextual help surface. Navigation integration is limited to discovery of admin menu links; there is no direct linkage into Navigation's own UI.

## Translation

All fixed labels/descriptions use `TranslatableMarkup`. Dynamic labels reuse the translated menu/local-action title. There is no `.po` file or locale test; translation quality and string extraction are **NOT_RUN**.

## Security boundaries

- The panel is only attached on admin routes and only for authenticated users with `use experimental keyboard access`.
- Route destinations are access-checked before display; destination routes repeat access checks.
- The preferences and site-default forms use dedicated permissions and CSRF-protected Form API submissions.
- Import is JSON-only and validated; no `eval`, no dynamic handlers.
- No keystroke content is sent anywhere.
- The module does not modify core, existing content or existing permissions.
