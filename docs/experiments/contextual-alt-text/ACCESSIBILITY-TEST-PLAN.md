# Contextual alternative text: manual accessibility test plan

Status: **NOT_RUN**. No NVDA, VoiceOver, JAWS, Dragon or Voice Control session
has been recorded. Automated checks do not establish WCAG 2.2 conformance.

Target: WCAG 2.2 AA; ATAG 2.0 B.2.3 where the interface supports authoring.

## Environments to record

| Environment | Details |
| --- | --- |
| Windows + NVDA | Windows, NVDA, browser and display scaling |
| macOS + VoiceOver | macOS, VoiceOver, Safari and Chrome |
| Speech recognition | Dragon or macOS Voice Control, browser and command set |
| Keyboard only | Browser, OS, 320px and zoom levels |
| Touch | Device, OS, browser, orientation |

## Tasks

1. Find the occurrence that needs review using the form outline.
2. Distinguish needs-review, contextual and decorative states without colour.
3. Provide contextual alternative text and record a review.
4. Change the shared Media Library default and confirm reviewed occurrences
   do not change.
5. Switch to the shared-default preview and compare the same occurrence.
6. Mark a decorative occurrence and confirm `alt=""` in the inspector.
7. Confirm a linked image cannot become decorative without a link name.
8. Run the checker and distinguish failure, warning, pass and human-review
   rows.
9. Apply a simulated AI suggestion and confirm it is not marked reviewed.
10. Undo a saved change and reset an override.
11. Change the content language and confirm no automatic translation occurs.
12. Change the legacy policy and confirm blocking is only explicit.

## Keyboard checks

- Tab order: skip link, page actions, demonstration controls, outline, media
  cards, occurrence controls, actions.
- Media asset cards are buttons and expose selection with `aria-pressed`.
- Every radio group and checkbox is operable with Space.
- The outline list is focusable and scrollable by keyboard.
- Selecting the occurrence link opens it and focuses the decision control.
- Focus is visible on links, buttons, radios, checkboxes, selects, textareas
  and code panels.
- Bulk and state changes do not move focus unexpectedly.
- No keyboard trap in the outline, preview link or code panels.
- 200% and 400% zoom keep all controls reachable.

## Screen reader checks

### NVDA

1. Read the outline as a list. Confirm the review count is part of the
   occurrence link name.
2. Activate the occurrence link. Confirm focus lands on the decision control
   and the state description is understandable.
3. Select contextual mode. Confirm the textarea becomes enabled and required
   state is conveyed.
4. Enter text and confirm the state badge and description update without an
   unexpected announcement on every keystroke.
5. Check "I reviewed this image in this context". Confirm the state changes to
   contextual and the outline review count disappears.
6. Select decorative mode and confirm the empty alternative is explained.
7. Switch to the functional context and confirm the decorative option is
   disabled and why.
8. Read the HTML and JSON panels. Confirm they are reachable and readable.
9. Run the checker. Confirm failures, warnings and review decisions are
   distinguishable by text, not colour.

### VoiceOver

Repeat in Safari and Chrome. Pay particular attention to:

- the state badge label and icon being announced once, not twice;
- the shared-default preview explanation;
- the code panel reading order;
- the disabled decorative radio in the functional context;
- the review checkbox state.

## Speech recognition

1. Say visible names: "Show form outline", "Hide form outline", "Run checker",
   "Save occurrence (simulated)", "Reset override", "Apply suggestion".
2. Say a context name such as "Urban forestry".
3. Say a mode name such as "Provide contextual alternative text".
4. Confirm no control requires hover, a single-character shortcut or an icon
   name that differs from the visible label.

## Visual and preference checks

| Condition | Check |
| --- | --- |
| Light, dark, system | State badges, error text, borders and focus remain distinguishable. |
| Forced colours | State icons/text, selected asset, focus and checker classes remain visible without colour. |
| Reduced motion | Selecting an occurrence does not animate a smooth scroll. |
| 320px | No horizontal scrolling; outline stacks; controls remain usable. |
| 200%/400% zoom | No clipping; code panels remain scrollable. |
| Increased text spacing | No horizontal scrolling; long labels wrap. |
| RTL | Outline, media grid, metadata and state layout mirror. |
| Touch | Controls are at least 44px where practical. |

## Record template

For each check record date, tester, environment, task, expected and actual
result, evidence, status and follow-up. Use `PASS`, `FAIL`, `SKIPPED`,
`INCONCLUSIVE`, `NOT_RUN` or `INFRASTRUCTURE_ERROR`. A missing browser or
screen reader is never a pass.

## Current status

| Check | Status |
| --- | --- |
| Keyboard-only prototype | NOT_RUN as a human session; automated focus checks pass |
| NVDA | NOT_RUN |
| VoiceOver | NOT_RUN |
| Dragon / Voice Control | NOT_RUN |
| Forced colours, 400% zoom, text spacing | NOT_RUN by a person; automated reflow checks only |
| Real Drupal media field | NOT_IMPLEMENTED |
