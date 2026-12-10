# Date-picker interoperability laboratory

Public fixture: `reports/experiments/date-picker-lab/` (published under `/experiments/date-picker-lab/`). The cross-project comparison is at `reports/components/date-picker/` (`/components/date-picker/`).

This is **component research**, not a recommendation to replace Drupal's date/datetime element. It establishes reproducible browser evidence and manual procedures; it does not establish Drupal or AT compatibility.

## Why this pilot

Wagtail's date/datetime AT research (#12487) tested eight AT environments against nine widget variants and closed in January 2025, but the public record is a recording and screenshots rather than a written per-task findings table. Wagtail's native-vs-custom decision (#8056) remains open. Drupal's Form API `datetime` element defaults to native `date` + `time` inputs; Default Admin is the primary administrative theme for the Drupal target; the jQuery UI picker was removed in #3072906, and #3081515 proposes a new accessible library. Native controls, segmented inputs and modal calendars have different trade-offs.

## Controls in the lab

1. Native `<input type="date">` with min/max and native validation.
2. Native `<input type="datetime-local">` with min/max.
3. Segmented day/month/year fieldset (GOV.UK-style), no auto-tab.
4. Dialog calendar with a keyboard grid, month navigation, Escape and focus return.

No third-party runtime is loaded in this comparison lab. Separately, the pinned component pages implement GOV.UK 6.6.0, Duet 1.4.0 and USWDS 3.14.0; React Spectrum, Wagtail's jQuery widget and Drupal's element remain candidates or blocked. See [COMPONENT-RESULTS.md](COMPONENT-RESULTS.md) and [DATE-PICKER-RESEARCH.md](DATE-PICKER-RESEARCH.md).

## Representative tasks

- Enter a date of birth (1900–2050).
- Enter a future publication date and local time.
- Correct an impossible segmented date (31 February).
- Select a date with the dialog calendar using arrow keys.
- Cancel with Escape and preserve the previous value.
- Repeat under dark, forced-colors, 320 px, RTL and text-spacing configurations.

Automated coverage is in `tests/playwright/observatory/date-picker.spec.ts` and `display-matrix.spec.ts`.

## Observed results (2026-12-05, local Chromium)

- 1 task test passed: native date, native datetime, segmented error and correction, calendar open/arrow/Enter/Escape, focus return.
- 6 display-profile checks passed: light, dark, forced colors, narrow, RTL, text spacing.
- axe checkpoints executed at initial, error, dialog-open and final states. The tests fail on violations; incomplete results are attached and treated as not evaluated. The closed calendar dialog causes an `aria-valid-attr-value` incomplete result because `aria-controls` references a hidden dialog; this is recorded, not counted as clean. An earlier forced-colors `color-contrast` finding was fixed by mapping header/error text to `CanvasText`; the current evidence has no violations. This is not a WCAG pass.
- No Drupal, Safari, Firefox, iOS/Android or AT session was run.

## Manual procedure

For each control and task:

1. Use keyboard only. Record how you enter/clear/validate the value.
2. Open any picker. Record the accessible name, role, value, instructions and initial focus.
3. Navigate months/years/days. Record announcements; test Home/End/Page Up/Page Down.
4. Select and cancel. Record focus return and value preservation.
5. Trigger an invalid/empty value. Record error summary, association, announcement and recovery.
6. Test min/max and impossible dates; record whether constraints are communicated before submission.
7. Test 200%/400% zoom, forced colors, dark mode and mobile.
8. Test locale formats and timezone/DST. For `datetime-local`, record whether a DST gap can be represented.
9. For speech input, try addressing Day, Month and Year separately; record ambiguity.
10. Save screenshots/recording; do not infer native picker UI from DOM.

## Research questions

1. Does Drupal's split `date` + `time` produce two labels/tab stops that AT users can distinguish?
2. Is the field label + invisible "Date"/"Time" title enough for Dragon/Voice Control?
3. Are min/max errors associated with the date child or the fieldset?
4. Does `datetime-local` lose timezone/DST clarity relative to split inputs?
5. Which constraints (no weekends, no past dates) are communicable before submission?
6. What is the cost of year navigation for a 1900–2050 birth date?
7. Do browser-native pickers expose equivalent keyboard models across platforms?
8. Which failures can Playwright/axe detect, and which require manual AT?
9. Does Claro styling alter forced-colors/zoom behavior relative to the native control?
10. What migration path from the removed jQuery picker preserves user expectations?

## Limits

Native browser calendar popups may be outside the DOM and cannot be reliably observed by Playwright or axe. CSS/forced-colors behavior may be platform-owned. This lab cannot prove a native control is better; it can make the comparison reproducible.

## Sources

- [Wagtail #12487](https://github.com/wagtail/wagtail/issues/12487), [#8056](https://github.com/wagtail/wagtail/issues/8056)
- [Drupal #3081515](https://www.drupal.org/project/drupal/issues/3081515), [#3072906](https://www.drupal.org/project/drupal/issues/3072906)
- [GOV.UK date input](https://design-system.service.gov.uk/components/date-input/), [USWDS date picker](https://designsystem.digital.gov/components/date-picker/)
- [Duet Date Picker](https://github.com/duetds/date-picker), [React Spectrum DatePicker](https://react-spectrum.adobe.com/react-spectrum/DatePicker.html)
- [MDN date](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date), [datetime-local](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/datetime-local)
