# Date-picker laboratory evidence

Generated 2026-12-05 by `tests/playwright/scripts/date-picker-evidence.mjs` on local Chromium.

- `default.png`, `error.png`, `calendar-open.png`, `forced-colors.png`, `narrow.png`
- `measurements.json`: axe status, violations/incomplete counts and reflow width per state.

The default/error/forced-colors/narrow checkpoints report axe **INCOMPLETE** for `aria-valid-attr-value` because the closed calendar `<dialog>` is referenced by `aria-controls`; axe cannot determine whether the referenced ID exists while the dialog is hidden. This is recorded as incomplete, not as a pass. The calendar-open and post-filter states have no incomplete results.

`color-contrast` violations found in an earlier forced-colors run were fixed by mapping the header and error text to `CanvasText`/`Canvas` in forced-colors mode. The current evidence has no violations. This does not establish WCAG conformance; native picker UI and AT were not observed.
