# Default Admin: remove redundant landmark roles

**Status:** candidate patch, not submitted. Not applied to this fork's `core/` and not registered in `composer.json`. The upstream issue draft is in `docs/testing/DRUPAL-CORE-DRAFTS.md`.

- Patch: `default-admin-redundant-landmark-roles.patch`
- Target: upstream Drupal `main` at `c1024f1b532c` (2026-12-23, still the tip per `git ls-remote` on that date).
- `git apply --check` passes on a clean upstream tree. It also passes on this fork's `core/` (checked only, not applied).
- Evidence and rerunnable scripts: `default-admin-redundant-landmark-roles-evidence/`.

## How the roles came back

1. [#2655794](https://www.drupal.org/project/drupal/issues/2655794) removed role attributes that repeat the native role of `<main>`, `<nav>`, `<aside>`, `<header>` and `<footer>` from Claro, Olivero, Starterkit, Umami and module templates. Committed 2026-02-13 as `3fd5767ae80` on `main` and `75a55279cc0` on 11.x, not backported to 11.3.x. Change record: [node/3566225](https://www.drupal.org/node/3566225) (11.4.0).
2. [#3556948](https://www.drupal.org/project/drupal/issues/3556948) merged Gin as the Admin theme on 2026-03-01 (`9fc3187d7c`). Its copies of the same templates still had the roles.
3. [#3576646](https://www.drupal.org/project/drupal/issues/3576646) renamed it to Default Admin on 2026-03-23.

## What the patch changes (24 lines in 12 files)

All paths are under `core/themes/default_admin/`. Line numbers are on upstream `c1024f1b532c`.

| File | Line | Change |
|---|---|---|
| `templates/navigation/breadcrumb.html.twig` | 11 | `<nav role="navigation">` to `<nav>` (keeps `aria-labelledby`) |
| `templates/navigation/toolbar.html.twig` | 35 | `<nav role="navigation">` to `<nav>` (keeps `aria-label`) |
| `templates/navigation/toolbar.html.twig` | 38 | `<nav role="navigation">` to `<nav>` (tray with no label) |
| `templates/page/page.html.twig` | 62 | `<nav role="navigation">` to `<nav>` (keeps `aria-labelledby`) |
| `templates/page/page.html.twig` | 106 | `<main role="main">` to `<main>` |
| `templates/page/page--layout-builder.html.twig` | 45 | `<main role="main">` to `<main>` |
| `templates/views/pager.html.twig` | 39 | `<nav role="navigation">` to `<nav>` (keeps `aria-labelledby`) |
| `templates/views/views-mini-pager.html.twig` | 22 | drops `.setAttribute('role', 'navigation')` (keeps `aria-labelledby`) |
| `templates/system/install-page.html.twig` | 14, 26, 31, 40, 46 | `header`, two `aside`, `main`, `footer` |
| `templates/system/maintenance-page.html.twig` | 18, 25, 30, 41 | `header`, `aside`, `main`, `footer` |
| `templates/system/maintenance-page--front.html.twig` | 17, 24, 29, 40 | `header`, `aside`, `main`, `footer` |
| `css/theme/maintenance-page.pcss.css` | 67 | `header[role="banner"]` to `header` |
| `css/theme/maintenance-page.css` | 74 | same, in the compiled file |
| `js/mobile.install.js` | 18 | `querySelector('header[role="banner"]')` to `querySelector('header')` |

The three selector changes are required. Without them, the installer step indicator ("3/7") loses its positioning, and `mobile.install.js` gets `null` back and throws when it calls `appendChild`. The new selectors are the ones #2655794 used for Claro's copies of the same files. For `mobile.install.js` the patch's blob ids (`a55e120` to `c9a5f1f`) are the same as Claro's before and after that commit. The patched file is byte-for-byte what core already accepted for Claro. Both files are only attached on the install and maintenance pages (`default_admin/maintenance-page` and `default_admin/install-page` libraries). In those page templates the page header is the first `<header>`, so `querySelector('header')` still finds it. Markup rendered into the content region was not checked.

Every `<header>` and `<footer>` changed here is a direct child of `.layout-container`, not inside `article`, `aside`, `main`, `nav` or `section`. So they map to `banner` and `contentinfo`, and the explicit roles are redundant.

## Tests that would need updating

None. I searched every `tests/` folder of the full upstream tree (96 of them) for `role` together with `navigation`, `main`, `banner`, `contentinfo` or `complementary`, and for `element[role...]` selectors and XPaths. The only matches target `<div>` elements, which have no implicit role. They are not affected:

- `core/profiles/standard/tests/src/Traits/StandardTestTrait.php:87`: `div#block-default-admin-help` with `role="complementary"`.
- `core/modules/language/tests/src/Functional/LanguageSwitchingTest.php:108,131`: a `div` with `role="navigation"`.

The three test XPaths that #2655794 had to relax (`BlockTest`, `BlockUiTest`, `CommentTypeTest`) already use `//header`, `//footer` and `nav`.

Note: `git archive` leaves out every `tests/` folder because core marks them `export-ignore`. Search a `read-tree` plus `checkout-index` export instead (see Rerun below).

## Verification

| Check | Result |
|---|---|
| Scanner on upstream before the patch | 21 template hits, plus 3 `role="button"` links in PHP (`scan-upstream-before.tsv`) |
| Scanner on upstream after the patch | only the 3 `role="button"` links remain (deliberate: `<a>` is a link, so these are overrides, not repeats) |
| `git apply --check` on upstream `main` | passes |
| `node --check js/mobile.install.js` | passes |
| Chromium 149 native accessibility tree, before vs after, all 9 changed templates | identical roles and names (`ax-tree-chromium.txt`) |
| axe-core 4.14.1 `aria-allowed-role`, default options, all 18 fixtures | 0 violations before and after |
| axe-core 4.14.1 `aria-allowed-role` with `allowImplicit: false`, all 18 fixtures | 21 on the 9 before fixtures (6 navigation, 5 main, 4 complementary, 3 banner, 3 contentinfo), 0 on the 9 after fixtures (`axe-allow-implicit.txt`) |
| Same, on `axe-control.html` | flags `<ul role="list">` and a nested `<header role="banner">`; does not flag `<a role="button">` or `<div role="navigation">` |

The accessibility tree check renders each template before and after as static HTML (`twig2html.py` keeps every if/else branch and fills prints with placeholder text). It then reads Chromium's own tree over the DevTools protocol (`Accessibility.getFullAXTree`). It does not use Playwright's ARIA snapshot, which computes roles in JavaScript rather than reading the browser's tree.

**Not verified:**

- Rendered Drupal pages in a DDEV site.
- Firefox and Safari accessibility trees.
- Any screen reader.
- `yarn build:css`, ESLint, Stylelint and Prettier. Core's `node_modules` is not installed here. I edited the compiled `maintenance-page.css` by hand to match its source; PostCSS passes this plain selector through unchanged. GitLab CI on a merge request runs these.
- The installer step indicator at narrow widths. This needs a manual check at 375 px or less.

## Observations outside this patch

- `toolbar.html.twig:38` renders a `<nav>` with no accessible name when a tray has no label. If more than one such tray renders, there are several unnamed navigation landmarks. This is a separate issue. The patch only removes the role.
- `role="button"` on links in `field_ui` `FieldStorageAddController`, `media_library` `MediaLibraryUiBuilder` and `default_admin` `PreprocessHooks` is deliberate and not redundant.

## Detecting this class of issue in the Observatory

axe never reports these roles by default. In axe-core 4.14.1 the `aria-allowed-role` check (tag `best-practice`, which the crawl already runs through `CRAWL_TAGS`) defaults to `allowImplicit: true`. That option accepts any role equal to the element's implicit role.

Options, in order of preference:

1. **No new dependency: a second axe pass with `allowImplicit: false`.** Run `aria-allowed-role` alone with the check option set to `false`, then keep only the nodes the default pass did not report. Tested here on fixtures built from all nine templates: it flags all 21 roles before the patch and nothing after. Caveats:
   - axe words these results as "not allowed", which overstates a NOT RECOMMENDED practice, so the report needs its own wording.
   - It also flags core's deliberate `<ul role="list">`, which restores list semantics in Safari when `list-style: none`. Filter it with `ignoredTags: ['ul', 'ol']` or by role.
   - It flags `role="banner"` on a nested `<header>`. That is a wrong role rather than a redundant one, and is worth keeping as a separate finding.

   This is a change to the crawl code, not a dependency, but it changes what the crawl reports, so it needs the owner's go-ahead.
2. **If a validator is wanted: html-validate's `no-redundant-role` rule** (html-validate 11.30.0, MIT, Node). Prefer it over the W3C Nu validator:
   - It reports exactly this class, with clear wording ("Redundant role").
   - It has `include` and `exclude` options (since 10.11.0), so `role="list"` can be excluded.
   - It runs in Node on the HTML the crawl already captures.

   The Nu validator needs a Java runtime and the `vnu` jar, mixes these in with every other HTML conformance warning, and reports them only as warnings. Either one is a new dependency and needs the owner's approval first. Neither is added here.

Sources: W3C ARIA in HTML, Recommendation 11 August 2026, section 4 (https://www.w3.org/TR/html-aria/#docconformance); html-validate rule page (https://html-validate.org/rules/no-redundant-role.html); axe-core 4.14.1 source in `tests/playwright/node_modules/axe-core/axe.js` (`ariaAllowedRoleEvaluate`, `getElementUnallowedRoles`).

## Rerun

Run from the main checkout root, the folder that holds the bare upstream store `workspaces/sources/drupal-core`. The browser steps need a normal terminal, because headless Chromium cannot start inside the agent sandbox.

```bash
B=workspaces/sources/drupal-core; U=$(mktemp -d "$TMPDIR/upstream.XXXXXX")
GIT_INDEX_FILE=$TMPDIR/upstream.idx git --git-dir=$B --work-tree=$U read-tree main
GIT_INDEX_FILE=$TMPDIR/upstream.idx git --git-dir=$B --work-tree=$U checkout-index -a -f
python3 -I patches/default-admin-redundant-landmark-roles-evidence/redundant-roles.py $U
(cd $U && git apply --check $OLDPWD/patches/default-admin-redundant-landmark-roles.patch)
```

`compare.mjs` and `axe-implicit.mjs` take (relative or absolute paths) the Playwright package folder (`tests/playwright/node_modules/playwright`), the axe file (`tests/playwright/node_modules/axe-core/axe.min.js`, `axe-implicit.mjs` only) and a folder of fixtures. Build the fixtures with `twig2html.py` from each template before and after the patch. Name them `<template>.before.html` and `<template>.after.html`.

## AI assistance and provenance

- AI-assisted: yes
- Tool used: Claude Code (Claude Opus 5.5)
- External code copied: no. The template and selector changes mirror the approach committed in #2655794. The scripts are original.
- External sources consulted: drupal.org issues and change record listed above, W3C ARIA in HTML, html-validate rule docs, axe-core 4.14.1 source.
- Copyright concern: none known
