# Personalized keyboard access — static experiment

**Live page:** https://mgifford.github.io/drupal-main-observatory/experiments/keyboard-shortcuts/

This is an independent development prototype, not official Drupal documentation or a production module. It demonstrates a command registry, personalized keymaps, conflict detection, a shortcut recorder, a command palette and generated documentation.

## Pages

- [Demo](index.html): Drupal-like admin page with navigation, content, media, article form, outline, details sections, validation errors, preview and simulated save.
- [Keyboard preferences](preferences.html): inherit/customize/disable, global opt-out, conflicts, import/export.
- [Shortcut tester](shortcut-tester.html): record a combination, inspect normalization and conflicts, manual fallback.
- [Generated documentation](documentation.html): effective keymap, filters, print and Markdown export.

## Data

- `commands.json`: trusted command metadata and stable IDs.
- `default-keymap.json`: proposed Drupal defaults.
- `site-keymap.json`: example site policy (Preview changed to `Alt+Shift+V`; Toggle navigation disabled).
- `keymap.schema.json`: portable personal keymap schema.
- `known-conflicts.json`: partial, attributed external-conflict catalogue.
- `shortcuts.js`: dependency-free registry/resolution/execution engine.
- `evidence/`: local screenshots and measurements; not a conformance claim.

## Key semantics

- Missing personal override = inherit.
- String = personal replacement.
- `null` = disable that keyboard binding.
- Global off = no optional shortcut executes; overrides are retained.
- Duplicate active bindings in overlapping scopes are not silently resolved; the engine refuses to execute and reports a conflict.
- Every command has a visible conventional control and a palette entry.
- Imports are JSON data only; no executable handlers.

## Verify

```sh
cd tests/playwright
npx playwright test --config=playwright.experiments.config.ts experiments/keyboard-shortcuts.spec.ts
```

The suite covers 16 static scenarios, including axe, 320 px, RTL/dark and no-JavaScript. Real Drupal, AT and recipe verification are separate and **NOT_RUN**. See `docs/experiments/keyboard-shortcuts/`.
