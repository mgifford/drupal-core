# Drupal core discussion drafts (not submitted)

Checked 2026-12-05. No public issue, comment or merge request was created. Do not submit without owner review.

## Date and datetime accessibility (#3081515)

**Recommendation: do not open a new core issue.** [#3081515](https://www.drupal.org/project/drupal/issues/3081515), “Add a new accessible date/time picker library,” is active and tagged for accessibility review. Add a focused comment or evidence link only if the lab produces something that is not already in that issue.

### Draft comment

> I have been building an independent, site-free date/datetime laboratory for the Drupal Main Observatory. It currently compares native `date`, native `datetime-local`, a segmented day/month/year fieldset and a keyboard-operable dialog calendar under light/dark/forced-colors/320 px/RTL/text-spacing configurations.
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

## Default Admin redundant landmark roles (new issue)

Checked 2026-12-23 against upstream `main` at `c1024f1b532c`. Nothing was posted.

**Recommendation: open one new core issue as a child of [#3585823](https://www.drupal.org/project/drupal/issues/3585823), "[Meta] Improve the accessibility of the Default Admin theme".** The original issue, [#2655794](https://www.drupal.org/project/drupal/issues/2655794), is closed (fixed). It was committed on 2026-02-13, two weeks before Gin was merged as the Admin theme ([#3556948](https://www.drupal.org/project/drupal/issues/3556948), 2026-03-01), so it never covered these templates. The drupal.org convention is to open a follow-up that links a closed (fixed) issue rather than reopen it.

How the search for an existing issue was done (by Claude Code on 2026-12-23; confirm before posting):

- Read #2655794 and its related issues through the drupal.org API: [#2655764](https://www.drupal.org/project/drupal/issues/2655764) (nav), [#2862904](https://www.drupal.org/project/drupal/issues/2862904) (main) and [#2939485](https://www.drupal.org/project/drupal/issues/2939485) (pager). All three were closed as duplicates of #2655794 in 2018.
- Read every issue in core's "Admin theme" component (211 issues, the component Default Admin issues use) and the 150 newest in "markup". None proposes removing these roles. The nearest are about other landmarks: [#3583486](https://www.drupal.org/project/drupal/issues/3583486) (top bar landmark, needs work) and [#3587678](https://www.drupal.org/project/drupal/issues/3587678) (status message `contentinfo`, fixed).
- General web searches, including ones aimed at Gin's queue, found no matching issue.
- drupal.org's own issue search redirects scripted requests, so it was not used. Search it by hand once more before posting.

Candidate patch, notes and evidence: `patches/default-admin-redundant-landmark-roles.patch` and `patches/default-admin-redundant-landmark-roles.md`.

### Draft issue

The checks described in the draft were run by Claude Code, not by hand. Repeat or confirm them, and add the AI disclosure, before posting. Step 1 of "Steps to reproduce" is read from the template; it has not been checked on a running site.

- **Title:** Remove redundant WAI-ARIA role attributes from Default Admin templates
- **Project / version / component:** Drupal core, `main`, Admin theme
- **Category / priority:** Bug report, Normal (as #2655794)
- **Tags:** Accessibility, HTML Validation (as #2655794)
- **Parent:** #3585823. **Related:** #2655794, [#2467827](https://www.drupal.org/project/drupal/issues/2467827) ([META] W3C validation for Drupal Core)

> **Problem/Motivation**
>
> #2655794 removed role attributes that repeat the native semantics of `<main>`, `<nav>`, `<aside>`, `<header>` and `<footer>` from core templates ([change record](https://www.drupal.org/node/3566225)). The Default Admin theme was merged afterwards (#3556948), and its copies of the same templates still have them. On `main` there are 21, all in `core/themes/default_admin/templates/`, and none in any other core template:
>
> - `<nav role="navigation">` (6): `navigation/breadcrumb.html.twig`, `navigation/toolbar.html.twig` (2), `page/page.html.twig`, `views/pager.html.twig`, `views/views-mini-pager.html.twig` (through `.setAttribute('role', 'navigation')`)
> - `<main role="main">` (5): `page/page.html.twig`, `page/page--layout-builder.html.twig`, `system/install-page.html.twig`, `system/maintenance-page.html.twig`, `system/maintenance-page--front.html.twig`
> - `<aside role="complementary">` (4), `<header role="banner">` (3) and `<footer role="contentinfo">` (3) in the three `system/` page templates
>
> Each of those `<header>` and `<footer>` elements is a direct child of `.layout-container`, so they map to `banner` and `contentinfo` without the attribute.
>
> Two files select on the role. Both need to change with the templates:
>
> - `css/theme/maintenance-page.pcss.css` (and the compiled `.css`) has `header[role="banner"]`.
> - `js/mobile.install.js` has `document.querySelector('header[role="banner"]')`. Without the role it gets `null`, and the installer step indicator is never added.
>
> **Steps to reproduce**
>
> 1. With Default Admin as the administration theme, view the source of `/admin/content`. It contains `<main class="page-content clearfix" role="main">`.
> 2. Or run this from the Drupal root. It lists all 21, including the one set with `setAttribute()`:
>    `grep -rnE "role=\"(navigation|main|banner|contentinfo|complementary)\"|setAttribute\('role', 'navigation'\)" core/themes/default_admin/templates`
>
> **Proposed resolution**
>
> - Remove the 21 role attributes. Keep every `aria-label` and `aria-labelledby`.
> - Change `header[role="banner"]` to `header` in the maintenance page CSS and in `mobile.install.js`, as #2655794 did for Claro's copies of those files.
>
> No test asserts these attributes, so no test changes are needed.
>
> **Remaining tasks**
>
> - Review the merge request.
> - Run `yarn build:css` to confirm the compiled CSS matches the source.
> - Manually check the installer at 375 px wide: the step indicator (for example "3/7") still appears in the header.
> - Decide where it lands. #2655794 went to `main` and 11.x but not 11.3.x, in case sites styled or scripted against the attributes.
> - Possible follow-up: `toolbar.html.twig` renders a `<nav>` with no accessible name when a tray has no label.
>
> **User interface changes**
>
> None expected. The patch removes attributes and updates two selectors to match.
>
> **Accessibility notes**
>
> - W3C ARIA in HTML (Recommendation, 11 August 2026), [section 4](https://www.w3.org/TR/html-aria/#docconformance), says setting a role that matches an element's implicit role is NOT RECOMMENDED (RFC 2119: the same as SHOULD NOT). It also asks conformance checkers to flag it. The element rows for [`nav`](https://www.w3.org/TR/html-aria/#el-nav), [`main`](https://www.w3.org/TR/html-aria/#el-main), [`aside`](https://www.w3.org/TR/html-aria/#el-aside), [`header`](https://www.w3.org/TR/html-aria/#el-header) and [`footer`](https://www.w3.org/TR/html-aria/#el-footer) list these implicit roles. `header` and `footer` get them only outside `article`, `aside`, `main`, `nav` and `section`, which is the case here.
> - The roles were added for browsers that did not expose these elements' roles. Core no longer supports those browsers: Internet Explorer 11 support was dropped for Drupal 10 ([#3155358](https://www.drupal.org/project/drupal/issues/3155358)).
> - Removing them should not change the accessibility tree. In Chromium 149, the native accessibility tree (read over the DevTools protocol) had identical roles and accessible names before and after for all nine changed templates. The test used static HTML made from each template, with every if/else branch kept and placeholder text, not rendered Drupal pages. Firefox and Safari were not checked; HTML-AAM gives these elements the same roles on every platform, so the same result is expected there. No screen reader testing was done, and no difference is expected.
> - Out of scope: `role="button"` on links in `FieldStorageAddController`, `MediaLibraryUiBuilder` and Default Admin's `PreprocessHooks`. A link's implicit role is `link`, so those set a different role and are not redundant.
>
> **API changes**
>
> None. Sub-themes or contrib CSS and JS that select `[role="banner"]`, `[role="main"]` and so on in Default Admin markup would need element selectors instead.
>
> **Data model changes**
>
> None.
>
> **Release notes snippet**
>
> None needed. Consider adding the Default Admin templates to the existing change record [node/3566225](https://www.drupal.org/node/3566225) instead of writing a new one.

**[Space for your introduction, observations, and AI disclosure required by drupal.org.]**
