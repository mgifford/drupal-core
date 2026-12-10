# Drupal core discussion drafts (not submitted)

Checked 2026-12-05. No public issue, comment or merge request was created. Do not submit without owner review.

## Date and datetime accessibility (#3081515)

**Recommendation: do not open a new core issue.** [#3081515](https://www.drupal.org/project/drupal/issues/3081515), “Add a new accessible date/time picker library,” is active and tagged for accessibility review. Add a focused comment or evidence link only if the lab produces something that is not already in that issue.

### Draft comment

> I have been building an independent, site-free date/datetime laboratory for the Drupal Quality Observatory. It currently compares native `date`, native `datetime-local`, a segmented day/month/year fieldset and a keyboard-operable dialog calendar under light/dark/forced-colors/320 px/RTL/text-spacing configurations.
>
> The automated fixture checks cover keyboard entry, validation/error association, calendar arrows/Enter/Escape, focus return and reflow. They do **not** establish how the browser-native picker or assistive technology behaves; a pinned Drupal site and manual AT sessions are still required.
>
> Questions I would bring to this issue:
> - Does the split `date` + `time` element expose distinguishable names/roles for its two children?
> - Are year-range and other constraints communicated before submission?
> - How should errors be associated when the date and time are separate controls?
> - Does `datetime-local` make timezone/DST semantics clearer or less clear than split inputs?
> - What minimum manual AT matrix would the maintainers accept before choosing a library?
>
> Fixture/procedures: `reports/experiments/date-picker-lab/` and `docs/testing/DATE-PICKER-LAB.md` (in my fork). I can provide a sanitized evidence summary.

## Testing infrastructure

No new core issue is recommended at this stage. The Observatory's task/state inventory, Playwright helpers and evidence schema are repository-level infrastructure; they do not require a core change. If a Drupal test-only readiness hook is later needed (for dialog/AJAX settled state), check for an existing issue first and propose it separately.

## Related existing issues

- [#3081515](https://www.drupal.org/project/drupal/issues/3081515) — date/time picker library (active).
- [#3072906](https://www.drupal.org/project/drupal/issues/3072906) — remove jQuery UI datepicker (closed fixed).
- [#3532392](https://www.drupal.org/project/drupal/issues/3532392) — hotkey API (keyboard experiment; separate).
- [#12487](https://github.com/wagtail/wagtail/issues/12487), [#8056](https://github.com/wagtail/wagtail/issues/8056) — Wagtail date-picker AT research and open product decision.

**[Space for your introduction, observations, and AI disclosure required by drupal.org.]**
