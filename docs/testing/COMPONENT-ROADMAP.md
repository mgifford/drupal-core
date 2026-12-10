# Component research roadmap

The date/datetime pilot is the first registry entry. Expansion is prioritized by reuse, risk and the ability to compare actual upstream implementations. Do not implement all of these in the initial round.

| Priority | Component | Why | Initial upstream candidates | Drupal target |
| ---: | --- | --- | --- | --- |
| 1 | Autocomplete | High-frequency, AT-sensitive, AJAX/announcement risk | Drupal Form API autocomplete, React Aria ComboBox, USWDS combo box | Default Admin + Claro/Gin |
| 2 | Dialogs | Media/selection/modal focus and traps | Drupal Dialog API/Media Library, Duet calendar, React Aria Dialog | Default Admin |
| 3 | Disclosure controls | Complex forms and progressive disclosure | Drupal `details`, GOV.UK details, USWDS accordion | Default Admin |
| 4 | Form validation | Error summary/association/recovery | Drupal Form API, GOV.UK error summary, USWDS | Default Admin |
| 5 | Content reordering | Keyboard/non-drag alternative | Drupal tabledrag, Wagtail InlinePanel, React Aria drag | Default Admin |
| 6 | Rich-text editors | CKEditor 5, link/image dialogs, shortcuts | Drupal CKEditor 5, Wagtail Draftail | Default Admin |
| 7 | Status messages | Announced/persistent, AJAX insertion | Drupal messenger, Wagtail messages, USWDS alerts | Default Admin |
| 8 | Command palettes | Keyboard/discovery/interoperability | Drupal EAX/Coffee, Wagtail command palette, GitHub Hotkey | Default Admin |

## Rules for adding a component

1. Add the component to the registry with shared tasks/procedures.
2. Pin at least two actual implementations where possible; do not substitute a locally invented control for upstream.
3. Document fidelity, license, release/commit, local modifications and build.
4. Use a framework-specific adapter only for mounting/interaction; keep task intent and evidence shared.
5. Add automated task/state checks, then manual/AT procedures. Never infer AT compatibility.
6. Preserve prior evidence and compare only compatible conditions.
7. Check upstream issues before proposing a core change; leave space for the owner's introduction.

## Drupal theme

**Default Admin** is the primary Drupal administrative theme for this research. Claro/Gin differences are a separate configuration variable, not silently mixed into one result.

## Not in this round

- Full expansion to all eight components.
- A production recommendation for any date picker.
- Replacing Drupal's date/datetime element.
- Automated AT claims.
