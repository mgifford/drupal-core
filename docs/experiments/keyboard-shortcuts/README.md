# Personalized keyboard access — experiment

**Status:** static prototype verified locally; functional Drupal module present but not runtime-verified. No core changes.

- Static demo: https://mgifford.github.io/drupal-main-observatory/experiments/keyboard-shortcuts/
- Source: `reports/experiments/keyboard-shortcuts/`
- Drupal module: `modules/custom/drupal_keyboard_access/`
- Shared task spec: `docs/testing/experiments/keyboard-shortcuts.feature`
- Module documentation: `modules/custom/drupal_keyboard_access/README.md`

## What this tests

The experiment asks whether Drupal can provide **useful defaults, personal control, discoverability and generated documentation** without treating keyboard shortcuts as a substitute for accessible controls.

The static page and module share:

- stable command IDs for the core subset;
- proposed default bindings;
- the letter/digit keymap grammar;
- per-user inherit/replace/disable semantics;
- site-level defaults;
- conflict policy (no silent winner);
- an attributed external-conflict catalogue;
- Gherkin scenarios and documentation conventions.

They do **not** share an execution engine: the static page uses a small native dispatcher; the Drupal module uses a narrower native handler. GitHub Hotkey was evaluated but not adopted for this stage. See [MODULE-EVALUATION.md](MODULE-EVALUATION.md).

## Prototype surfaces

| Page | Purpose |
| --- | --- |
| `index.html` | Drupal-like admin demo: navigation, content, media, article form, outline, errors, preview, save, palette, help |
| `preferences.html` | Personal inherit/customize/disable, global off, conflicts, import/export |
| `shortcut-tester.html` | Record a combination, inspect normalization/matches/conflicts, manual fallback, save |
| `documentation.html` | Generated effective keymap, filters, print, Markdown |

Static server: `node tests/playwright/scripts/serve-reports.mjs` from the repo root, then open `http://127.0.0.1:4173/experiments/keyboard-shortcuts/`.

## Proposed defaults (experimental)

| Command | Default |
| --- | --- |
| Open command palette | Alt+Shift+K |
| Focus administrative search | Alt+Shift+F |
| Toggle navigation | Alt+Shift+N |
| Keyboard help | Alt+Shift+H |
| Jump to main content | Alt+Shift+M |
| Find first validation error | Alt+Shift+E |
| Toggle form outline | Alt+Shift+O |
| Collapse all sections | Alt+Shift+C |
| Expand all sections | Alt+Shift+X |
| Preview content (static only) | Alt+Shift+P (site override V) |
| Save draft (static only) | Alt+Shift+S |

The **site default** in `site-keymap.json` changes Preview to `Alt+Shift+V` and disables Toggle navigation. This demonstrates precedence and site policy. No default is claimed to be conflict-free. `Alt+Shift` can produce characters on macOS/international layouts; every shortcut is remappable or disableable and the runtime ignores editable fields.

## Key findings

1. **A command registry is the maintainable unit**, not a keydown handler per feature. Metadata, defaults, scope, route/action, help and tests derive from it.
2. **User control is the differentiator.** Wagtail ships scoped shortcuts, a help dialog and a single on/off setting, but its 7.4 ATAG audit still records A.3.1.5 (customize keyboard access) as a failure. A keymap + recorder + import/export is a meaningful contribution.
3. **Conflicts must not be resolved by last-writer-wins.** The prototype detects duplicates and refuses to execute ambiguous bindings; preferences expose resolution.
4. **Site policy needs a middle layer.** A site default can change or disable a binding; a personal override wins and survives.
5. **Documentation must be generated** from the same registry, or it drifts immediately.
6. **Executable JSON is a security boundary.** Imports are data only; handlers and access checks remain server-side.
7. **Generic “save/preview” shortcuts are unsafe.** The static demo simulates those actions; the Drupal module deliberately omits generic preview/draft shortcuts until entity/form-specific integration is tested.

## Verification

```sh
cd tests/playwright
npx playwright test --config=playwright.experiments.config.ts
```

- 16 static keyboard tests passed locally (including axe, 320 px, no-JS, RTL/dark).
- 5 module-JavaScript fixture tests passed locally.
- 22 resolver assertions and the 13-ID shared contract passed.
- Real Drupal install, PHPUnit, cache, translation, recipe application and manual AT checks: **NOT_RUN**. DDEV/Docker did not respond in this session.

See [VERIFICATION.md](VERIFICATION.md), [ACCESSIBILITY-TEST-PLAN.md](ACCESSIBILITY-TEST-PLAN.md), [COMPATIBILITY.md](COMPATIBILITY.md), [PERFORMANCE.md](PERFORMANCE.md), [RESEARCH.md](RESEARCH.md), [PROPOSAL.md](PROPOSAL.md), and [MODULE-EVALUATION.md](MODULE-EVALUATION.md).

## Deliberate limits

- No Drupal core modification.
- No push, publication, issue, comment, documentation change or pull request was made.
- No manual assistive-technology result is claimed.
- No default is declared universally safe.
- No destructive command or arbitrary form submission.
- Site/recipe/module are development samples, not production-ready.
