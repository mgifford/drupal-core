# Form Outline: manual accessibility test plan

Status: **NOT_RUN**. No NVDA, JAWS, VoiceOver, Dragon, Voice Control or other
assistive-technology session has been recorded for this experiment. Automated
and axe-core checks are not WCAG conformance and do not replace this plan.

Target: WCAG 2.2 AA. Relevant authoring-tool expectations: ATAG 2.0 Part A
where the interface supports authoring.

## Test environments

Record exact versions and dates for every session.

| Environment | Minimum record |
| --- | --- |
| Windows + NVDA | Windows version, NVDA version, browser and version, display scaling |
| macOS + VoiceOver | macOS version, VoiceOver version, Safari and Chrome versions |
| Speech recognition | Dragon version or macOS Voice Control, browser, command set |
| Keyboard only | Browser, OS, viewport, zoom |
| Touch | Device, OS, browser, orientation |

## Static demonstration

URL: `https://mgifford.github.io/drupal-main-observatory/experiments/form-outline/`
(local copy: `reports/experiments/form-outline/index.html`).

Drupal module: use a disposable site after applying
`fixtures/recipes/form_outline_demo`; see
[README.md](README.md).

## Core tasks

1. Find the `Form outline` navigation landmark and read its links.
2. Move to the Media section with the outline.
3. Open the error summary after simulated validation failures.
4. Move from each error summary link to the invalid field.
5. Correct each error and confirm the error count clears.
6. Save and confirm the simulated status message.
7. Hide and show the outline without losing form content.
8. Complete the form without a mouse.

## Keyboard checks

- Tab order: skip link, page actions, demonstration controls, outline, form.
- Every outline link is reachable and activated with Enter.
- The outline list itself is focusable and can be scrolled with the keyboard.
- Focus is visible on every control, including links, buttons, the disclosure
  summaries and the scrollable list.
- Selecting a section opens its collapsed ancestors and moves focus to a
  visible destination.
- Bulk collapse does not leave focus inside a closed section.
- No keyboard trap in the outline, nested components or error summary.
- Space and Enter are not repurposed for custom shortcuts.
- Browser zoom at 200% and 400% keeps all controls reachable.

## Screen reader checks

### NVDA

1. Start NVDA with the browser in browse mode.
2. Navigate by landmarks. Confirm exactly one navigation landmark named
   "Form outline" and that it is distinguishable from the breadcrumb and
   content-action navigation.
3. Read the outline as a list. Confirm nested sections are announced as nested
   lists and link names are not truncated.
4. Confirm the current section is conveyed by `aria-current` and that the
   visible triangle is not the only indication.
5. Trigger the simulated errors. Confirm the error summary is readable and each
   link names the field and the error.
6. Activate an error link. Confirm focus moves to the field and the associated
   error is read through `aria-describedby`.
7. Correct the field. Confirm the count in the outline changes and the error
   summary updates without an unexpected focus jump.
8. Collapse and expand all sections. Confirm the action and result are
   announced and no focus is lost.
9. Hide the outline. Confirm focus moves to the "Show form outline" control.

### VoiceOver

Repeat the NVDA sequence in Safari and Chrome. Pay particular attention to:

- the disclosure summary announcement for collapsed sections;
- the `aria-current` announcement on the current outline link;
- the error count text inside the link name;
- the scrollable list when it is focused;
- reading order at 320 CSS pixels and in a right-to-left layout.

Record any difference between Safari and Chrome.

## Speech recognition checks

Use Dragon or macOS Voice Control. Do not rely on hover.

1. Say the visible names "Show form outline", "Hide form outline", "Collapse
   all sections", "Expand all sections" and "Simulate validation errors".
2. Say a section name such as "Media" and confirm the link is discoverable and
   activatable by its visible text.
3. Confirm no control requires a single-character shortcut or a hover reveal.
4. Confirm "Hide form outline" and "Show form outline" are distinct names and
   do not depend on an icon.
5. Confirm the visible and accessible names match closely enough that voice
   control can target them.

## Visual and preference checks

| Condition | Check |
| --- | --- |
| Light, dark and system appearance | Text, borders, focus ring and error text remain distinguishable. |
| Forced-colors mode | Current-section marker, error marker and focus indicator remain visible without colour. |
| Reduced motion | Selecting a section does not animate a smooth scroll. |
| 320 CSS pixels | No horizontal scrolling; outline stacks above the form; controls remain 44px high where practical. |
| 200% and 400% zoom | No clipping; all content remains reachable. |
| Increased text spacing | No horizontal scrolling; long labels wrap without truncation. |
| Right-to-left | Outline, indentation, prefixes and focus order mirror correctly. |
| Touch | Links and buttons are at least 44 by 44 CSS pixels where practical; no hover-only action. |

## Expected results and status vocabulary

Use `PASS`, `FAIL`, `SKIPPED`, `INCONCLUSIVE`, `NOT_RUN` or
`INFRASTRUCTURE_ERROR`. A missing screen reader, browser or test site is
`NOT_RUN` or `INFRASTRUCTURE_ERROR`, never `PASS`.

Record for every check:

- date, tester, environment and versions;
- task and step;
- expected and actual result;
- evidence (transcript, recording, screenshot);
- status and any follow-up issue.

## Current status

| Check | Status |
| --- | --- |
| Keyboard-only static demonstration | NOT_RUN as a human session; automated focus checks pass |
| NVDA static demonstration | NOT_RUN |
| VoiceOver static demonstration | NOT_RUN |
| Dragon / Voice Control | NOT_RUN |
| Drupal module with a screen reader | NOT_RUN |
| Forced colors, 400% zoom and text spacing by a person | NOT_RUN; automated reflow checks only |
| RTL by a person | NOT_RUN; automated layout check only |

## Do not claim

Do not describe any row above as passed based on the Playwright or axe-core
results. Automated checks can catch some missing names, roles and contrast
failures. They cannot establish whether the outline is understandable, whether
the error text is useful, or whether the current-section behaviour makes sense
to a screen reader user.
