# Date-picker research record

Checked 2026-12-05. Documentary research; no manual AT testing was performed. Statuses can change.

## Options

| Option | Status at check | Architecture | Strengths | Limits |
| --- | --- | --- | --- | --- |
| Drupal Form API `datetime` | Native-first, implemented; jQuery UI removed in #3072906; #3081515 proposes a new accessible library | Splits into native `date` + `time` children; supports opt-in `datetime-local`; year range → min/max; timezone property but no submit adjustment | No JS dependency by default; native platform behavior; per-field timezone | Two controls/tab stops/labels/errors; constraints limited to year range; timezone/DST clarity untested |
| Native `date` / `datetime-local` | Widely available | Browser/OS-owned | Familiar, mobile, platform zoom/contrast | Cross-browser inconsistency; picker not styleable/observable; AT support pair-dependent; DST/local-time ambiguity |
| Wagtail jQuery datetime chooser | In use; replacement proposal #8056 open | Django widgets + jQuery plugin + Telepath | Configurable format/day/time; existing admin integration | jQuery-era; format/locale coupling; security findings; not a Drupal option |
| Duet Date Picker | **Archived** 2024-03-19, MIT | Stencil web component, ~10 kb | APG dialog, full keyboard map, min/max, localization, audit | Unmaintained; date-only; shadow DOM; typed values still need validation |
| React Spectrum DatePicker | Active, Apache-2.0 | React Aria + internationalized date; DateField + Calendar | Timezone-aware, granularity, international calendars, ISO submission | React/design-system coupling; large dependency surface; not a Form API drop-in |
| GOV.UK date input | Active, MIT | Three plain text inputs in a fieldset; no JS | Fieldset/legend, hint, autocomplete bday, error group, no auto-tab | No calendar; requires known date/format; server-side validation |
| USWDS date picker | Active; component page reports 13/16 pass, 1 exception, 2 conditional | Progressive-enhancement JS over text input | Published test status, keyboard map, min/max, forced-colors focus | mm/dd/yyyy default; typed-entry history; no time; JS init |
| Keybindy/OpenKeyNav | Not date-specific | — | — | Not relevant to date input comparison |

## What Wagtail's research establishes

- #12487 completed an 8-AT × 9-widget matrix (NVDA/Firefox, JAWS/Edge, VoiceOver macOS/iOS, TalkBack, Dragon, Voice Control, Windows contrast themes; native date, native datetime-local, jQuery date/datetime, Duet, React Spectrum date/datetime, Django widgets).
- The public evidence is a recording and screenshots; the issue does not publish a written per-task/per-AT findings table. Do not infer task-level outcomes from the checked matrix.
- #8056 remains open; no product decision to replace the jQuery widget. The reasoning includes weak `datetime-local` support in Safari/VoiceOver and Dragon, but a judgment that it may still be better than the incumbent.
- Native pickers differ by platform; static snapshots cannot exercise stateful picker behavior.

## Implications for Drupal

1. Treat the Drupal `datetime` element and native `datetime-local` as separate test targets.
2. Record the actual browser/OS/AT pair; do not generalise "native is accessible".
3. Test two-control label/error/tab-stop costs, timezone/DST, min/max communication and year navigation.
4. Do not add a third-party picker until the lab has evidence and a maintenance/security review.
5. Check #3081515 before proposing a new Drupal issue; do not duplicate active work.

## Open questions

- Can the split date+time children be addressed unambiguously by speech input?
- Are errors associated with the right child or the group?
- Does `datetime-local` make the timezone/DST model less clear than split inputs?
- How are non-year-range constraints communicated?
- Which native picker behaviors are outside DOM/axe observation?
- What manual suite is the minimum that automation cannot replace?

## Sources

- [Wagtail #12487](https://github.com/wagtail/wagtail/issues/12487), [#8056](https://github.com/wagtail/wagtail/issues/8056), [testing video](https://www.youtube.com/watch?v=qEeqg059t3Y)
- [Drupal #3081515](https://www.drupal.org/project/drupal/issues/3081515), [#3072906](https://www.drupal.org/project/drupal/issues/3072906)
- [Drupal Datetime element](https://git.drupalcode.org/project/drupal/-/blob/main/core/lib/Drupal/Core/Datetime/Element/Datetime.php)
- [Duet](https://github.com/duetds/date-picker), [React Spectrum](https://react-spectrum.adobe.com/react-spectrum/DatePicker.html), [GOV.UK](https://design-system.service.gov.uk/components/date-input/), [USWDS](https://designsystem.digital.gov/components/date-picker/)
- [MDN date](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date), [datetime-local](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/datetime-local)
