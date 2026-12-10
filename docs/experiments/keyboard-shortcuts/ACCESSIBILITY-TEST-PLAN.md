# Accessibility test plan — personalized keyboard access

Target: WCAG 2.2 AA, with ATAG A.3.1.3/A.3.1.5/A.3.1.6 as design objectives (not conformance claims). Automated checks cannot establish conformance.

## Automated (implemented)

- Playwright: command opens from shortcut and visible control; search/filter; Escape/focus return; form commands; preview/save; preferences persistence; global off; duplicate conflict; import/export; recorder; generated docs; no-JS; 320 px; RTL/dark.
- axe-core: initial index, palette open, preferences, tester, documentation. Gate: 0 critical/serious. This is a floor only.
- Module JS fixture: real module JS with synthetic Drupal/once; safe form actions and conflict warning.
- Regression policy: no `outline: none`; native controls first; no positive `tabindex`; dialog uses `showModal`; focus returns.

## Manual keyboard (required, not run)

1. Start at browser chrome; Tab through every control. Verify logical order, visible focus, no positive tabindex, no focus on hidden controls.
2. Open/close palette/help with shortcut and button; verify focus moves to search/close, Escape closes, focus returns to invoker.
3. Tab/Shift+Tab inside dialogs; verify no escape into the page while open; test repeated open/close and nested dialogs.
4. Open preferences; customize/disable/restore; verify status announcements and focus stays stable after filtering/rendering.
5. Record a shortcut; cancel; record again; use manual fallback; invalid value; confirm. Verify no ordinary typing is captured outside recording.
6. Trigger all form commands. Verify no accidental submission, no lost unsaved changes, no validation bypass.
7. Resolve a conflict; verify ambiguous binding does not execute and status is announced.
8. Disable all shortcuts; verify palette/buttons/links remain and stored preferences survive.
9. Test 200%/400% zoom, 320 px width, text spacing, RTL, forced colors, dark mode, reduced motion; verify focus is not obscured by the panel/header.
10. Test with JavaScript disabled: panel conventional links, form, outline, native controls; palette is inert but not the only route.

## Assistive technology (required, not run)

Record browser, OS, AT name/version, voice/language, display, keyboard layout and exact steps.

| AT | Tasks |
| --- | --- |
| NVDA + Firefox | virtual cursor/browse vs focus mode; panel controls; dialog announcement; first-error focus; conflict status |
| JAWS + Edge | forms mode; shortcut interception; dialog; first-error and outline commands |
| VoiceOver + Safari | VO modifier interactions; dialog; focus return; live status |
| Dragon / Voice Control | visible labels; “click Commands”; no aria-label that contradicts visible text; spoken shortcut names |
| Adaptive keyboard / switch | reachable controls; no timing; no hover-only; target size |
| Non-US layout / IME / dead keys / AltGraph | composition, key values, Option+Shift characters, Ctrl+Alt, recording |
| Zoom/low vision | 200/400%, reflow, focus visibility/contrast |

For each: task success, errors, announcement text, focus location, recovery, observed intercepts. Do not infer AT behavior from Chromium.

## Conflict and interoperability matrix

- Browsers: Chrome, Firefox, Safari, Edge.
- OS: Windows, macOS, Linux, iOS/iPadOS, Android.
- AT: NVDA, JAWS, VoiceOver, Dragon, Voice Control.
- Layouts: US, UK, German (AltGraph), French AZERTY, Japanese IME.
- Browser/OS reserved: Ctrl/Cmd+S/P/K, Alt+F4, Cmd+Tab, VO keys, JAWS/NVDA browse keys, CKEditor Alt+F10/F11.
- Record “not received,” “received but intercepted,” “executed twice,” “text inserted,” “browser action” separately.

## Pass/fail rules

- A shortcut is not “accessible” because it works for one tester.
- An automated axe pass is not a WCAG pass.
- A binding can be available, unavailable, disabled, conflicting, or unassigned; each must be communicated distinctly.
- Any command without a conventional control fails the design requirement.
- Any destructive/unconfirmed action or generic form submission is a stop-ship design defect.
