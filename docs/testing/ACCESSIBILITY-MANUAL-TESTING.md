# Manual and assistive-technology testing procedures

Automated checks cannot establish WCAG conformance or AT compatibility. These procedures produce reviewable evidence; they do not replace evaluation by experienced disabled users.

## When to use

Use for every task in `config/accessibility/inventory.yml` before marking a binding `VERIFIED` with a manual method. Use at least one screen reader and one keyboard-only session per representative task before a release assessment.

## Evidence record

Record:

- date and assessor (initials or public handle);
- target (product, exact commit/release, URL/path);
- Drupal/PHP/DB/theme/modules/recipes;
- task ID and state IDs;
- browser, OS, viewport/zoom, display configuration;
- AT name/version, voice/language, keyboard layout;
- procedure steps;
- expected and observed outcome;
- focus location after each step;
- error/status announcement text (verbatim where possible);
- screenshots or recording references;
- WCAG/ATAG candidates and *why*;
- uncertainty, limitations, review status.

Use `PASS`, `FAIL`, `SKIPPED`, `NOT_RUN`, `INCONCLUSIVE`, `INFRASTRUCTURE_ERROR`. A skipped test is not a pass. A simulated screen reader is not an AT session.

## Universal keyboard procedure

1. Reload, then press Tab from browser chrome. Record the first focusable element and every focus move.
2. Confirm visible focus, logical order, no positive tabindex, no focus on hidden content.
3. Enter and leave every dialog/disclosure with Tab/Shift+Tab/Escape. Confirm focus return.
4. Complete the task without a pointer. Record dead ends and recovery.
5. Repeat with JavaScript disabled where the task should remain operable.
6. Test 200% and 400% zoom and 320 CSS px reflow; check focus not obscured.
7. Test forced colors, dark mode, increased contrast where supported, reduced motion and text spacing.
8. Check status/error announcements and associations, not just visibility.

## Task-specific procedures

### `media.insert_existing_image`

Preconditions: editor account, existing image, editable article.

1. Focus **Add media**. Activate with Enter/Space. Record dialog name and initial focus.
2. Tab to an existing asset; verify name, selection state and whether the image description is announced.
3. Select it; verify selected state is announced and Insert becomes enabled.
4. Insert; verify dialog closes and focus is in/at the contextual alternative-text field, not lost to the trigger or body.
5. Save without alt text; verify error summary is focusable, errors are associated, and the image/field are reachable.
6. Correct and save. Verify focus/status and that the title/body were preserved.
7. Repeat with Escape/cancel; verify focus returns to **Add media**.

### `form.recover_from_validation_error`

1. Submit incomplete form. Verify error summary focus, error count, each link.
2. Follow each link; verify the section opens, the field is focused, and the error is associated.
3. Correct one field; verify its error clears without losing others.
4. Correct all; save; verify success status and no stale error.
5. Test with a screen reader in browse and focus modes; record whether error text is announced once or duplicated.

### `form.navigate_complex_form`

1. Use the outline with keyboard only; verify each link's name and current-section state.
2. Open a nested/collapsed destination; verify ancestors open and focus lands logically.
3. Collapse/expand all; verify focus does not disappear.
4. Complete and save; verify no trap and no content loss.
5. Test the same on a Drupal vertical-tab form when available.

### `date.enter_and_correct`

See [DATE-PICKER-LAB.md](DATE-PICKER-LAB.md). Run native, segmented and dialog controls; record platform picker observations separately.

## AT matrix

| Environment | Minimum tasks |
| --- | --- |
| NVDA + Firefox | media, validation, complex form, date |
| NVDA + Chromium | date, validation |
| JAWS + Edge | media, validation, date |
| VoiceOver + Safari macOS | media, date, dialog |
| VoiceOver + Safari iOS | native date/datetime, mobile dialog |
| TalkBack + Chrome Android | native date/datetime |
| Dragon NaturallySpeaking | media, validation, date labels |
| Apple Voice Control | media, validation, date labels |
| Windows contrast themes | all representative states |

Additional: Linux/Orca where resources permit; non-US layouts, IME, dead keys, AltGraph.

## External contribution

A contributor can submit a Markdown/JSON evidence record without installing the Observatory. Include the target revision/version, exact browser/AT versions, task/state IDs, steps, observed behavior and a recording/screenshot. Maintainers review and mark the binding; submission alone is not verification.

## Known limitations

- Simulated accessibility trees and Guidepup transcripts are not human AT evidence.
- Native date/time picker UIs may be invisible to Playwright and DOM scanners.
- Voice-control label matching depends on visible names; `aria-label` cannot replace them.
- A clean automated scan is not a pass.
