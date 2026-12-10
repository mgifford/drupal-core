# Component research — upstream contribution drafts

**Draft only. Do not submit without owner review/approval.** Check current upstream status and whether the finding is already known before posting.

## Duet Date Picker — archived default-theme contrast finding

Observed 2026-12-06 in the pinned `@duetds/date-picker@1.4.0` default theme (Chromium, axe-core 4.11.4):

- Calendar month and year select labels and weekday headers use `#afafaf` on `#ffffff` (2.19:1).
- axe reports `color-contrast` on calendar labels; the current evidence is in `reports/components/date-picker/evidence/duet-date-picker/1.4.0/measurements.json`.
- The upstream repository is archived, so a public issue may receive no maintenance. Do not present this as a newly maintained project defect without checking its archive status and existing issues.

Possible contribution: a short issue/comment with browser, component version, exact selectors, screenshot and the 2.19:1 calculation — **only if the owner wants to pursue an archived project**.

## USWDS date picker — `aria-selected` on buttons

Observed 2026-12-06 in the pinned `@uswds/uswds@3.14.0` package (Chromium, axe-core 4.11.4):

- Calendar day controls are `<button>` elements carrying `aria-selected="false"`/`"true"`.
- `aria-selected` is not allowed on a button; axe reports `aria-allowed-attr` (critical) on 35 day buttons.
- Evidence: `reports/components/date-picker/evidence/uswds-date-picker/3.14.0/measurements.json`.
- Check the USWDS issue tracker and current release before reporting; this may already be known or fixed in a newer release. The Observatory did not modify the assets.

Possible contribution: a focused issue/comment with version, selector, axe rule, screenshot and whether the calendar selection is still conveyed by `aria-current`/focus.

## GOV.UK date input — harness note, not an upstream defect

The upstream date input has no client-side validation. The Observatory page adds a minimal harness to exercise error recovery. Do not file this as a GOV.UK bug; it is a documented local modification.

## Wagtail — shared date-picker research

Wagtail's #12487 completed an 8-AT × 9-widget matrix but the public record is a recording and screenshots, and #8056 remains open. A discussion draft asking about shared task definitions/evidence formats is in `WAGTAIL-DRAFT.md` (keyboard-focused) and can be adapted for date pickers. Do not imply Wagtail's research reached a native-vs-custom decision.

## W3C ATAG community

Potential shareable artifact: the task/state/procedure vocabulary and the rule that fixture/automated results are separate from AT evidence. Do not post to a W3C list without owner review and without checking the current ATAG working group process.

**[Space for your introduction, framing, and AI disclosure.]**
