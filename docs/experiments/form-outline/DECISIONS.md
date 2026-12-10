# Form Outline: dependency and design decisions

Decision date: 2026-12-05. Drupal core in this checkout reports
`12.0-dev`. The module, recipe and seed were later executed on a local DDEV
site on 2026-12-07; Drupal 11 and manual AT remain unverified. The
compatibility statements below are from project metadata and release info;
the separate runtime results are recorded in the experiment README.

## Machine name check

`form_outline` was checked against drupal.org on 2026-12-05. The project page
<https://www.drupal.org/project/form_outline> redirects to the Drupal.org 404
page, so the provisional machine name does not conflict with an existing
project. This is not a reservation of the name.

## Phase 1: contributed module assessment

| Project | Latest release checked | Declares Drupal 12? | Maintenance signal | Decision |
| --- | --- | --- | --- | --- |
| Field Group | 4.0.0 stable; 4.1.0-beta1 | No (`^10.3 \|\| ^11`) | Minimally maintained / maintenance fixes; open D12 issues | Not adopted |
| Form Layout | 1.0.4 | No (`^10.3 \|\| ^11`) | Actively maintained, new project | Not adopted |
| Paragraphs | 8.x-1.23 | No in the release; `^12` only in 8.x-1.x-dev | Actively maintained | Deferred |
| Paragraph Group | 4.0.0 | No | Actively maintained | Not adopted |
| Paragraphs Features | 2.3.0 | No | Actively maintained | Not adopted |
| Paragraphs Menu Anchor | 1.0.0-alpha1 | No | Alpha only | Not adopted |
| Paragraphs Visual Editor | 1.1.0 | No (`^11.3`) | Actively maintained | Not adopted |
| Paragraphs Frontend Editor | 1.0.0-beta2 | No (`^11.3`) | Beta, no security advisory coverage | Not adopted |

Sources: <https://www.drupal.org/project/field_group>,
<https://www.drupal.org/project/form_layout>,
<https://www.drupal.org/project/paragraphs>,
<https://www.drupal.org/project/paragraph_group>,
<https://www.drupal.org/project/paragraphs_features>,
<https://www.drupal.org/project/paragraphs_menu_anchor>,
<https://www.drupal.org/project/paragraphs_visual_editor>,
<https://www.drupal.org/project/paragraphs_frontend_editor>.
The Paragraphs D12 declaration is in 8.x-1.x-dev after the 8.x-1.23 release;
see <https://git.drupalcode.org/project/paragraphs/-/blob/8.x-1.x/paragraphs.info.yml>.

### Field Group and Form Layout compared

Both can create collapsible sections, and both derive IDs from machine names.
The differences that mattered here:

- **Form Layout** is form-only, has a separate "Manage form layout" tab, and
  does not nest sections. It marks and opens errored sections in PHP by
  comparing form errors with group children. It is the stronger model for
  server-side error association, but the release caps at Drupal 11.
- **Field Group** spans form and display and supports nested groups. Its
  validation aid opens hidden `<details>` ancestors in JavaScript by scanning
  `.error`; it does not create section-level ARIA associations. It is minimally
  maintained and has open Drupal 12 work.

Neither module provides a programmatic section-to-error relationship, a
form-aware outline, current-section state, or a named navigation landmark.
Adopting either would have added a Drupal 12 compatibility risk without
removing the work this experiment is testing.

## Decision: core-only first

Build on the Form API and core render elements:

1. Sections are existing `#type => 'details'` and `#type => 'fieldset'`
   elements with a non-empty `#title`.
2. `FormOutlineBuilder` marks each section with a stable `id` and
   `data-form-outline-*` attributes derived from the render array, not from
   page headings.
3. The JavaScript reads only those attributes. It ignores editor toolbars,
   modal content, hidden fields and unrelated navigation.
4. Vertical tabs are not treated as sections. Their `details` children are
   sections. On navigation the module clicks the matching vertical tab menu
   link before opening and focusing the target, so it does not replace the
   vertical tabs behaviour.
5. Error counts come from Drupal's own `aria-invalid` and
   `form-item--error` markers. The module does not replace inline form errors
   and does not claim that a count proves a message is adequate.

This is deliberately smaller than a Field Group or Form Layout integration.
It is also the version that can be reviewed without asking Drupal 12 users to
install an unverified dependency.

## Recipe decision

`fixtures/recipes/form_outline_demo` installs core modules plus the custom
`form_outline` module and creates a dedicated synthetic content type. It does
not modify Article or an existing content type. The demonstration image is
synthetic and stored at `fixtures/form-outline/street.png`; the seed script
creates a node only in the demonstration bundle.

The recipe is a fixture, not a production content model. It has not been
applied in this environment. The reasons are recorded in
[README.md](README.md): no Docker, DDEV, database or Composer vendor tree.

## Wagtail lessons applied

The implementation follows these lessons from the Wagtail minimap issue
history:

| Lesson | Source | Applied here |
| --- | --- | --- |
| No hover-only affordance | Wagtail #9666, #12175 | The show/hide control is a real button or checkbox; it is never hover-only. |
| Name the control for purpose and state | Wagtail #9666 | "Show form outline" / "Hide form outline"; `aria-expanded` on the show control. |
| Error activation must reach the field | Wagtail #10055, #12128 | The error summary links focus the field; the outline opens ancestors and focuses the section. |
| One shared error model | Wagtail #10395 | Counts use Drupal's own invalid/error markers; no second definition of an error. |
| Unique, meaningful labels | Wagtail #13220 | Section labels come from Form API titles or explicit data labels; they are not truncated. |
| Collapsed regions must not trap scrolling | Wagtail #14649 | The outline list is focusable (`tabindex="0"`); the nav is static at narrow widths. |
| Active section is non-visual too | Wagtail #8673, #10055 | `aria-current="location"` plus a visible marker and border. |
| Do not announce scroll changes | Observatory accessibility rules | No live region is updated by scrolling. |

## Remaining gaps

- No nested/repeated component grouping in the Drupal recipe. Core has no
  repeatable section primitive beyond field cardinality; Paragraphs is not
  Drupal 12-ready in a stable release.
- Section-level error association is visual and textual in the outline, not a
  full `aria-describedby` relationship between a section heading and every
  child error. Drupal's element-level errors remain authoritative.
- The vertical-tab activation path is covered by a module fixture test, not by
  a real Drupal browser run.
- The recipe's `createIfNotExists` actions for body, image and tags have been
  applied successfully on Drupal 12.0-dev; the recipe is not a production
  content model.
- The module has no PHPUnit or kernel test. PHP syntax was checked; functional
  correctness on Drupal 12 has now been exercised by the recipe, seed and
  three browser tests; full PHPUnit/kernel coverage remains unverified.
