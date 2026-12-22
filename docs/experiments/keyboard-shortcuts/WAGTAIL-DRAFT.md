# DRAFT — Wagtail community discussion: shared keyboard interoperability

**Status: draft only. Do not post without review and approval.**

## Suggested title

Learning from Wagtail’s keyboard work: toward a shared command/keymap contract?

## Draft

Hello Wagtail community,

I maintain an independent Drupal accessibility/testing project. I have been studying Wagtail’s keyboard work as prior art, especially the `KeyboardController`/`w-kbd` scoped bindings, the grouped shortcuts dialog, the account-level on/off setting, and the 7.1/7.2 discovery work (`?`, `/`). Thank you to Dhruvi Patel, Thibaud Colas and everyone who has contributed to this — it is unusually thoughtful CMS keyboard work.

I am not asking Wagtail to adopt Drupal’s approach, and I am not claiming Wagtail has solved customizable keyboard access. The 7.4 ATAG audit records A.3.1.5 as a failure because commands cannot be remapped; that is a useful, honest baseline. My experiment is trying to prototype a per-user keymap with inherit/replace/disable, conflict detection, import/export and generated documentation.

A few questions I would value your perspective on:

1. Has anyone explored a portable keymap format (command IDs + normalized bindings + scope) that could be shared across CMS projects, rather than each project inventing JSON?
2. How do you think about the boundary between a central command registry and per-element `data-hotkey`/`w-kbd` declarations?
3. What has worked for explaining external conflicts (browser/OS/screen reader/voice input) without overclaiming that a shortcut is safe?
4. Are there lessons from the `scope="global"` decision and the Mousetrap teardown/unbind behavior that a Drupal implementation should avoid?
5. Would a small interoperability note/tests comparing Wagtail and Drupal keymap semantics be useful to your accessibility work?

My current prototype is at `https://mgifford.github.io/drupal-main-observatory/experiments/keyboard-shortcuts/` (static, synthetic) and the Drupal module is in the same repository under `modules/custom/drupal_keyboard_access/`. It is experimental and not a conformance claim. I am happy to share the command/keymap contract and test scenarios; I would rather align early than create another incompatible shortcut vocabulary.

**[Space for your introduction and any project-specific context.]**

## Notes for the human reviewer

- Do not post this as a Wagtail issue or PR; it is a discussion draft.
- Verify the current ATAG audit status and links before posting.
- Do not claim Wagtail “fails accessibility” generally; cite only A.3.1.5 and its audit context.
- AI assistance must be disclosed per the destination’s rules; adapt the disclosure.
