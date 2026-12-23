# Recipe coverage plan for the Observatory run

**Status: plan only, written 2026-12-23. Nothing here is implemented.**
It proposes how `node scripts/drupal-test.mjs run` ([RUN.md](RUN.md)) could
exercise more of upstream Drupal core `main` than the Standard profile does.
It covers the rest of Phase 3 in
[MIGRATION-PLAN.md](../architecture/MIGRATION-PLAN.md) ("profiles, other
recipe sets and database snapshots") and the start of Phase 7 (Drupal CMS).
Decisions for the owner are collected under "Owner decisions" at the end.

Facts below were checked on 2026-12-23 against:

- upstream core `main` at
  [`c1024f1b532c`](https://git.drupalcode.org/project/drupal/-/commit/c1024f1b532c94993f5ea51dd87b80be5daba172)
  (Drupal `12.0-dev`), read from the source store
  `workspaces/sources/drupal-core` with `git --git-dir`;
- Drupal Core Lab `main` at
  [`ea47040166`](https://github.com/mgifford/drupal-core-lab/tree/ea47040166573f07176797c39fadb505a15fdfb0),
  read from a separate read-only clone (the owner's local clone
  `~/drupal-core-lab` was at `0b165af526`, 2026-12-01, and was not used or
  changed);
- Drupal CMS: Packagist metadata for `drupal/cms`, packages.drupal.org
  metadata for its modules, and the
  [`drupal_cms` development repository](https://git.drupalcode.org/project/drupal_cms)
  at `2.x` commit `a156f155aa70`;
- the run records under `workspaces/runs/drupal-core/` from PR 1
  (branch `feat/run-crawl-lighthouse-log`, commit `ea64d2dead`, not pushed).

## Why widen the run

Today the run installs the Standard profile and then
[`fixtures/recipes/observatory_smoke`](../../fixtures/recipes/observatory_smoke/recipe.yml),
which adds Basic page and Article content types with no fields. So:

- **CKEditor 5 never renders in the crawl.** Neither content type has a
  body field, the crawl skips the Basic block form, and its only text
  format page is `restricted_html`, which has no editor.
- **Media, comments, content moderation, workspaces, languages and
  JSON:API are never switched on.** Standard on `main` does not install
  them (`core/profiles/standard/standard.info.yml`).
- **Layout Builder is installed but unused.** Navigation depends on it
  (`core/modules/navigation/navigation.info.yml`), so Standard enables the
  module, but no display uses it.
- **There is no content.** The crawl sees add forms and listings, never a
  rendered node, comment or term.
- **The front end is Default Admin.** Standard sets both the default and
  the admin theme to `default_admin`
  (`core/profiles/standard/config/install/system.theme.yml`). Core `main`
  removed Olivero
  ([`8d87e80272`](https://git.drupalcode.org/project/drupal/-/commit/8d87e80272136cb5145655e01237dc6d5b9f358d),
  #3595089) and Claro
  ([`8eaf82d7b4`](https://git.drupalcode.org/project/drupal/-/commit/8eaf82d7b4fa91973165b1a20f4520bdaeedec56),
  #3584639); its only other themes are Stark and Starterkit.

The owner's point stands: to test functionality, the run needs recipes that
switch it on, and content to show it.

## 1. Candidate recipes

### Core's own recipes on `main`

`core/recipes/` has 21 recipes. Every one except `example` has a
`tests/src/Functional/GenericTest.php`, which applies the recipe twice on
the Minimal profile
(`core/modules/system/tests/src/Functional/Recipe/GenericRecipeTestBase.php`).
So core's own CI shows each applies on `main`, though not on top of
Standard.

| Recipe | Switches on | Already in Standard? |
| --- | --- | --- |
| `administrator_role`, `content_editor_role` | roles | yes |
| `basic_block_type` | `block_content`, Basic block | yes |
| `basic_html_format_editor`, `full_html_format_editor` | `ckeditor5`, two formats | yes |
| `restricted_html_format` | one format | yes |
| `core_recommended_admin_theme`, `_maintenance`, `_performance` | Default Admin, dblog, cron, caches | yes |
| `user_picture` | picture field | yes |
| `standard` | the above plus Field UI, Views UI, Navigation | it is the recipe form of Standard |
| `image_media_type`, `document_media_type`, `audio_media_type`, `local_video_media_type` | `media`, `media_library` | no |
| `remote_video_media_type` | oEmbed media | no |
| `tags_taxonomy` | Tags vocabulary | no (`taxonomy` is installed, the vocabulary is not) |
| `comment_base` | `comment` | no |
| `editorial_workflow` | `content_moderation`, `workflows` | no |
| `standard_responsive_images` | `responsive_image` | no |
| `example` | `node`, `text` | not useful |

Gone from `core/recipes/` on `main`: `article_content_type`,
`page_content_type`, `article_tags` (moved to `core/tests/fixtures/recipes/`
by [`72a59ae429`](https://git.drupalcode.org/project/drupal/-/commit/72a59ae429996217acce0b10284c7c14a2ea286c),
#3587118), `core_recommended_front_end_theme`
([`308cba9319`](https://git.drupalcode.org/project/drupal/-/commit/308cba9319f249a1c3b92c692a4af4d9f83a8106),
#3590882) and `feedback_contact_form`
([`1bd3c333fb`](https://git.drupalcode.org/project/drupal/-/commit/1bd3c333fbb484c1087b5ced1326192c0270b5d8),
#3553006).

Core modules on `main` that no core recipe switches on: `workspaces`,
`workspaces_ui`, `language`, `locale`, `content_translation`,
`config_translation`, `jsonapi`, `rest`, `serialization`, `basic_auth`,
`inline_form_errors`, `link`, `datetime_range`, `syslog`, `update`. A set
can install them from its own fixture recipe.

**`core/tests/fixtures/recipes/`** has 27 recipes. Three are content
models (`article_content_type`, `page_content_type`, `article_tags`); the
rest test the recipe system itself. The three content models are test
fixtures, not a supported API, and can change without notice, so this plan
does not depend on them: the sets below build their content types in this
repository's own fixture recipes.

**Two traps on top of Standard**, to check in the first set's PR:

- **Strict config.** On `main` a recipe's config is strict by default
  (`$this->strict = $config['strict'] ?? TRUE;` in
  `core/lib/Drupal/Core/Recipe/ConfigConfigurator.php`, with a todo for
  #3478669). A recipe whose config already exists with different values
  fails with `RecipePreExistingConfigException`. `observatory_smoke`
  creates `node.type.article` with its own name and description, so a
  richer Article recipe must be applied before it, not after.
- **Standard's optional config.** Standard ships `config/optional/` copies
  of all five media types, their fields and displays, the responsive image
  styles and `workflows.workflow.editorial`. Installing `media` or
  `content_moderation` later can install those first, and the core recipe
  then compares against them. If they differ, the recipe fails.

### This repository's fixtures

- `observatory_smoke`: the run's fixture today. Keep it as the last recipe
  of every set, so its `createIfNotExists` actions do nothing when a set
  already made richer types.
- `form_outline_demo` and `keyboard_access_demo`: need this repository's
  custom modules (`form_outline`, `drupal_keyboard_access`), which are not in
  upstream. Not candidates for an upstream run.

### Drupal Core Lab (read only)

On 2026-12-23, [`recipes/`](https://github.com/mgifford/drupal-core-lab/tree/ea47040166573f07176797c39fadb505a15fdfb0/recipes)
has 64 recipe folders (53 on 2026-11-20), 36 of them `repro_<nid>`
(25 then), and
[`reports/issues/`](https://github.com/mgifford/drupal-core-lab/tree/ea47040166573f07176797c39fadb505a15fdfb0/reports/issues)
has 56 issue folders (40 then). Counts are from `git ls-tree -d`, so
README files are not counted.

**The non-repro recipes** are copies of core recipes, including some that
`main` no longer has (`article_content_type`, `page_content_type`), plus
`replicate_core_testing`. Lab's `core_recommended_front_end_theme` still
installs Olivero, which `main` removed. Nothing there that core's own
recipes and this repository's fixtures cannot provide.

**The 36 reproductions**, checked against the extensions and recipe paths
on `main` by their `install:` and `recipes:` lists, config dependencies and
field types. None was applied.

| Result on `main` | Count | Examples |
| --- | --- | --- |
| Core modules only | 21 | `repro_3207233` (Workspaces UI), `repro_3545814` (Views exposed filters), `repro_3534229` (CKEditor toolbar UI), `repro_3630425` (multi-value widget) |
| Need core test modules (`form_test`, `system_test`) | 5 | `repro_2848307`, `repro_3604037`, `repro_3631321` |
| Blocked | 10 | Lab's own fixture modules (`lab_radios_*`, `table_scope_fixture`, `file_test_states`), contrib Toolbar or Claro, or the `text_with_summary` field type (`repro_3155130`) |

Eleven of the 36 build on
`core/tests/fixtures/recipes/article_content_type`, and 14 have an
`apply.sh` post-step that only Lab's tooling runs.

**How the Observatory should use them.** Reproducing an issue and
evaluating a patch belong to Core Lab (AGENTS.md, "Responsibilities"), so
the run should not apply `repro_*` recipes. They are still useful as a
checklist:

- They name the routes, widgets and starting state each known issue needs.
  The sets below include those routes, so the daily crawl observes them.
- Each set lists the Core Lab issues whose starting state it covers.
  `tools/known-issues.mjs recheck` and `reports/pattern-tracker-map.json`
  can then link a finding on that page to the issue, as candidates for a
  person to confirm, never as an automatic cause.
- Issues Core Lab records as closed are worth a recheck on `main`, such as
  #3615469 (Maintenance form link text), #3587661 (file widget Display
  checkbox label) and #3627936 (active workspace in dark mode).
  `status.json` is Core Lab's snapshot of drupal.org, not live status.

## 2. Proposed recipe sets

Four sets, in the order to build them. Each is a list of recipes applied
after Standard: core recipes from the pinned checkout, then one fixture
recipe from this repository, then `observatory_smoke`. Set ids use only
lowercase letters, digits and hyphens, so they fit the crawl's baseline
target rule (see section 4).

All four pass the dependency check on `main` at `c1024f1b532c`: every
module, theme and core recipe they name exists there. None has been applied
yet, so whether they apply cleanly on Standard (the traps above) is the
first thing each set's PR verifies.

### Set `authoring`: content model, media and the editor

The most value for the least risk: it is the first time the crawl would see
CKEditor 5, Media Library, file and link widgets and a populated node form.

- **Core recipes:** `image_media_type`, `document_media_type`,
  `audio_media_type`, `local_video_media_type`, `tags_taxonomy`,
  `comment_base`, `standard_responsive_images`. Left out:
  `remote_video_media_type`. Its pages can ask oembed.com for the provider
  list, which would make the run depend on the network.
- **Fixture recipe `observatory_authoring`** (new): Article with a body
  (`text_long`, Basic HTML, so CKEditor 5 loads), an image field, a media
  reference field using the Media Library widget, Tags, an unlimited file
  field with "Display" enabled, an unlimited link field and comments; Basic
  page with a body. It also installs `link`.
- **Later, in its own PR: default content.** Recipes on `main` import a
  `content/` folder (`core/lib/Drupal/Core/Recipe/Recipe.php`; see the fixture
  `core/tests/fixtures/recipes/default_content_base`). A published article
  with a comment, an unpublished article, a tagged term and one media item
  give the crawl rendered pages. Paths must not depend on node ids:
  use URL aliases if the importer keeps them, or resolve ids by UUID with a
  read-only site-state script, as the crawl already does for themes.

| Page id (proposed) | Path |
| --- | --- |
| `media-overview` | `/admin/content/media` |
| `media-grid` | `/admin/content/media-grid` |
| `media-add-image` | `/media/add/image` |
| `media-add-document` | `/media/add/document` |
| `media-add-video` | `/media/add/video` |
| `media-types` | `/admin/structure/media` |
| `media-type-image` | `/admin/structure/media/manage/image` |
| `comments` | `/admin/content/comment` |
| `comment-types` | `/admin/structure/comment` |
| `tags-overview` | `/admin/structure/taxonomy/manage/tags/overview` |
| `tag-add` | `/admin/structure/taxonomy/manage/tags/add` |
| `article-form-display` | `/admin/structure/types/manage/article/form-display` |
| `responsive-image-styles` | `/admin/config/media/responsive-image-style` |
| with default content | the published and unpublished article, the term page, the media item |

The existing `node-add-article` and `node-add-page` entries then show the
full forms. They keep their ids; the set's own baseline (section 4) keeps
their results apart from the base run's.

**Core Lab issues whose starting state this covers:** #3630425 (empty
actions header in the multi-value widget table), #3604037, #3619154 and
#3619387 (node form sidebar with more groups), #3603162 (media icons),
#867830 (unpublished entities, once there is default content). #3419891
(image dialog), #3587661 and #3618230 (file upload) are on these pages too,
but reaching their state takes interaction: a journey (Phase 5), not a crawl.

### Set `editorial`: moderation, revisions and workspaces

- **Core recipe:** `editorial_workflow`. It applies to no bundles
  (`type_settings.entity_types: {}`).
- **Fixture recipe `observatory_editorial`** (new): applies the workflow to
  Article only, with the `add_moderation:addNodeTypes` config action
  (`core/modules/content_moderation`), so the smoke suite's Basic page form
  is unchanged; installs `workspaces` and `workspaces_ui`. Core tests the
  two together (`WorkspaceContentModerationIntegrationTest`,
  `WorkspacesContentModerationStateTest`). Workspaces are content
  entities, so creating "Stage" needs default content or a small site
  script; the PR decides which.

| Page id (proposed) | Path |
| --- | --- |
| `moderated-content` | `/admin/content/moderated` |
| `workflows` | `/admin/config/workflow/workflows` |
| `workflow-editorial` | `/admin/config/workflow/workflows/manage/editorial` |
| `workspaces` | `/admin/config/workflow/workspaces` |
| `workspace-add` | `/admin/config/workflow/workspaces/add` |
| with default content | an article's revisions page and its latest revision (`/node/{node}/latest`) |

**Core Lab issues:** #3207233 (active workspace indication) and #3627936
(closed as fixed, needs dark mode, which the crawl does not emulate yet).

### Set `site-building`: Layout Builder and Views

- **Fixture recipe `observatory_site_building`** (new): creates the Basic
  page default view display if it is missing and turns on Layout Builder
  with the `enableLayoutBuilder` config action
  (`LayoutBuilderEntityViewDisplay`); adds a page View with exposed filters
  and exposed operators, the starting state of #3545814.

| Page id (proposed) | Path |
| --- | --- |
| `page-display` | `/admin/structure/types/manage/page/display` |
| `page-layout-default` | `/admin/structure/types/manage/page/display/default/layout` |
| `views-add` | `/admin/structure/views/add` |
| `views-edit-fixture` | `/admin/structure/views/view/<fixture view>` |
| `views-fixture-page` | the fixture View's page path |

**Core Lab issues:** #3545814 (exposed operators without accessible names).

### Set `multilingual`: languages, translation and right-to-left

- **Fixture recipe `observatory_multilingual`** (new): installs `language`,
  `locale`, `content_translation` and `config_translation`; adds French and
  Arabic (right to left); turns on URL prefix language detection if it is
  not already on, so the `/ar/` paths below resolve; turns on translation
  for Article.
- **No network.** `locale.settings` on `main` imports translations from
  `ftp.drupal.org` by default (`use_source: remote_and_local`,
  `import_enabled: true`), and there are none for `12.0-dev`. The recipe sets
  `use_source: local` and turns off import before it adds languages. The PR
  must show that no request leaves the site and how long the recipe takes.

| Page id (proposed) | Path |
| --- | --- |
| `languages` | `/admin/config/regional/language` |
| `language-add` | `/admin/config/regional/language/add` |
| `content-language` | `/admin/config/regional/content-language` |
| `translate-interface` | `/admin/config/regional/translate` |
| `config-translation` | `/admin/config/regional/config-translation` |
| `user-login-ar` | `/ar/user/login` |
| `node-add-article-ar` | `/ar/node/add/article` |

**Core Lab issues:** #3466040 (it uses French and Config Translation; its
modal needs a journey).

### Not proposed as sets

- **JSON:API and REST.** They answer with JSON, which an axe crawl cannot
  assess. A small HTTP probe (status, content type, response time) could
  join the smoke suite later; it is not a crawl set.
- **Inline Form Errors.** Core Lab tracks several of its issues, but they show
  only after a failed submission: a validation journey (Phase 5).
- **Core test modules** (`form_test`, `system_test`). They add test routes
  to the site under test, and need `extension_discovery_scan_tests`. They
  stay in Core Lab.

### First, without any set: pages Standard already has

Before any set machinery, the base crawl can cover Standard pages it skips
today. This needs no runner change: entries in
`tests/playwright/lib/pages.ts` and a re-recorded
`crawl-installed.drupal-core.json`.

| Page id (proposed) | Path | Why |
| --- | --- | --- |
| `text-format-basic-html` | `/admin/config/content/formats/manage/basic_html` | CKEditor 5 toolbar configuration (#3534229, #3637246) |
| `text-format-full-html` | `/admin/config/content/formats/manage/full_html` | as above |
| `permissions` | `/admin/people/permissions` | #3273054 |
| `account-settings` | `/admin/config/people/accounts` | vertical tabs (#3631321) |
| `maintenance` | `/admin/config/development/maintenance` | #3615469, closed: recheck |
| `performance` | `/admin/config/development/performance` | |
| `menu-main` | `/admin/structure/menu/manage/main` | #3593502 (at a small scale) |
| `views` | `/admin/structure/views` | Views UI listing |
| `views-edit-content` | `/admin/structure/views/view/content` | Views UI edit form |
| `block-content` | `/admin/content/block` | |
| `block-content-add` | `/block/add/basic` | its body field renders CKEditor 5 |
| `image-styles` | `/admin/config/media/image-styles` | |
| `article-fields` | `/admin/structure/types/manage/article/fields` | Field UI |
| `dblog` | `/admin/reports/dblog` | |
| `status-report` | `/admin/reports/status` | |

That is 15 pages, about 22 more seconds of crawl at today's rate (24 pages
in 35 s).

## 3. Drupal CMS

### Can it run on core `main`? Not today.

- **Composer.** `drupal/cms` 2.3.2 (released 2026-12-21) requires
  `drupal/core-recommended: ^11.5`, and every development branch on Packagist
  (`2.x-dev` to `0.x-dev`) has an `^11` constraint. `drupal/drupal_cms_helper`
  2.3.2, which the site template base requires, has `drupal/core: ^11.5-rc1`,
  and the site template base recipe itself requires `drupal/core: ^11.4`.
  Core `main` is `12.0-dev`, with the branch alias `dev-main` to `12.x-dev`
  in `core/composer.json`. None of these constraints accept it.
- **Drupal's own check.** An inline alias such as
  `"drupal/core": "12.x-dev as 11.99.0"`, or a path repository pointing at
  the pinned checkout, would only get Composer past the constraints. At
  install time Drupal compares each module's `core_version_requirement` with
  `\Drupal::VERSION`
  (`core/lib/Drupal/Core/Extension/InfoParserDynamic.php`, line 91) and
  refuses incompatible modules (`ModuleInstaller.php`, line 78). The alias
  would also make the run record report a core version that is not the one
  installed.
- **Contrib readiness.** The 2.x site template base
  (`recipes/drupal_cms_site_template_base`), the Starter template and the
  Accessibility Tools recipe require 39 packages directly. Their latest
  stable releases on 2026-12-23:
  - **22 declare Drupal 12:** Canvas, Mercury, Dashboard, ECA, Metatag,
    Pathauto, Editoria11y, Project Browser and others.
  - **4 declare it only in a pre-release:** Field Group, Klaro, Scheduler
    Content Moderation Integration, Token OR.
  - **13 do not declare it:** Automatic Updates, Autosave Form, Coffee,
    `drupal_cms_helper`, Focal Point, Login Email or Username (3.0.0
    declared it and 3.0.1 dropped it), Media Library Bulk Upload, Scheduler,
    SEO Checklist, Simple XML Sitemap, SVG Image, View Password, Yoast SEO.

  Their own dependencies were not checked.
- **Runtime.** Core `main` requires PHP 8.5 and Symfony 8 (`core/composer.json`:
  `php: >=8.5.0`, `symfony/http-kernel: ^8.2.2`). Whether CMS's contrib
  works on them is unknown.

### What it would test that core recipes cannot

The experience most new Drupal sites start from:

- the browser installer and site templates (`drupal_cms_installer`);
- Canvas page building;
- a real front-end theme (Mercury), where core `main` has only Stark;
- the dashboard and Project Browser;
- Automatic Updates;
- the Klaro consent banner;
- Editoria11y, an accessibility checker shown to authors;
- SEO tools, scheduling, autosave and trash;
- ECA automation;
- recipes for forms, search, multilingual and AI.

Much of this is authoring-tool accessibility (ATAG part B) that core alone
does not show.

### The risk

A CMS installation tests CMS's contrib on released core 11.5.x, locked by
CMS, not core `main`. AGENTS.md already says to record the installed
dependency set and core revision, and that a fix on `main` does not imply
the tested CMS release has it. Results from the two must never be compared
as one target, and a CMS finding must not be reported as a core `main`
regression.

### Recommendation

1. **Add Drupal CMS as a second, separately declared target, from the
   released project template.** `config/sources.yml` already declares
   `drupal-cms-project` (`type: composer-project`, `package: drupal/cms`,
   `version_policy: latest-compatible-stable`), and its handler is
   unimplemented (Phase 7). Install CMS's own locked core, not `main`.
   Give it its own DDEV project, baselines and records, and name the
   installed core version from its `composer.lock` in every record and
   report. Weekly, or when a CMS release appears, is enough; it moves
   slower than core `main`.
2. **Not before the core sets work**, as the migration plan's proposed
   ordering suggests: comparisons first, then wider targets.
3. **Optional and cheap: a CMS-on-`main` readiness probe.** A read-only
   check of CMS's constraints and its packages' declared core support
   against `main`, as done for this plan, recorded per run. It installs
   nothing and shows when CMS on `main` becomes possible. It needs network
   access to Packagist and packages.drupal.org.
4. **Not recommended:** aliasing core or patching contrib `info.yml` files
   to force CMS onto `main`. That would test a modified CMS that nobody
   runs.

## 4. How a set fits the runner

Everything here changes `scripts/lib/run.mjs`, `scripts/drupal-test.mjs`
and the crawl code, which PRs 1 to 4 are changing now. The work starts after
they merge.

### One site per commit, reinstalled when the set changes (recommended)

Three ways to give each set its own database were considered:

| Option | How | Cost | Verdict |
| --- | --- | --- | --- |
| A. Reinstall per set | One DDEV project and database per commit, as today. `state.json` records the installed set and its digest. A different set empties the database and installs again, the same way the run repairs an interrupted install. | Install 3.4 s and fixtures 1.3 s on a fresh run today (run `run-20261223T081922Z-64e38888`); set recipes add more, to be measured. No extra disk. | Recommended |
| B. A database snapshot per set | `ddev snapshot` keyed by commit, `composer.lock` digest and set digest, restored instead of reinstalling. | A snapshot per set per installation, in its `.ddev/db_snapshots/`. A snapshot only fits its own commit, because a database is not portable to newer code without `update.php`. The daily run is on a new commit most days, so it rarely saves anything. | Only when a set takes much longer to install than to restore (large default content); measure first |
| C. Multisite | One codebase, a `sites/<set>/` folder and database per set, extra DDEV host names. | Settings, files and host names per set; the install and account scripts become per site. | Not worth it while runs are one at a time |

Option A also gives the isolation AGENTS.md asks for: each set starts from a
clean install, so one set's state never carries into another's results. It
resets a database, which needs the owner's agreement (see "Owner
decisions"). That database is the runner's own disposable site under
`workspaces/installations/`, rebuilt from recipes. It is never the root
site.

### Naming and records

- **DDEV project:** unchanged, `obs-<source>-<sha12>`, one per commit. The
  set is site state, not a new project.
- **Collisions:** a run from another worktree on the same commit could
  reset the site in the middle of a run. This makes the known per-commit
  collision worse; the run lock in `workspaces/state/` only covers one
  checkout. The set PR should take a lock per installation as well.
- **Set definitions:** `config/recipe-sets.yml`, with id, description,
  ordered recipes, extra crawl page ids, the Core Lab issues it covers and
  whether it needs the network. The migration plan names
  `config/profiles/`, but "profile" already means a Drupal install profile
  and a crawl theme profile, so this plan uses "recipe set". The owner
  chooses the name.
- **Command:** `run --set <id>`. Without `--set`, the run is the base run,
  as today.
- **Run record:** `options.recipe_set`, plus
  `installation.recipe_set: {id, digest, recipes}` with each recipe's path
  and source (core checkout or this repository). The evidence manifest
  records the same, as AGENTS.md requires for installed configuration.
- **Upstream changes:** `--since` should default to the previous run of
  the same set, so "changes since" means since this set last ran.

### Crawl pages and baselines

- **Pages:** each set adds named entries to the crawl's page list, such as
  a `CRAWL_PAGE_SET` variable that appends the set's pages to `allPages`.
  Ids are new and never reused (`pages.ts`: "Never reuse or rename an id
  once results exist for it").
- **Baselines:** one per source and set. `baselineFileName` accepts a
  target matching `^[a-z0-9][a-z0-9-]{0,62}$`
  (`tests/playwright/lib/crawl.mjs` at `ea64d2dead`), so no dot or
  underscore. Use a double hyphen between source and set:
  `CRAWL_BASELINE_TARGET=drupal-core--authoring` gives
  `tests/playwright/baselines/axe/crawl-installed.drupal-core--authoring.json`.
  The base run keeps `crawl-installed.drupal-core.json`.
- **Recording:** each new baseline is recorded from a complete crawl with
  `crawl-baseline.mjs`, reviewed by a person and committed, as RUN.md
  describes for the base baseline.
- **Comparisons (PR 2):** compare a set run only with the previous run of
  the same source and set. A changed set digest or page list is a coverage
  change, reported as such, not a run to compare as equivalent.

### Time and disk

Measured on the base run (run `run-20261223T092814Z-442e2283`, `--crawl
--lighthouse`, 130.4 s, site reused): `ddev-start` 14.2 s, smoke 5.4 s,
evidence with Lighthouse 65.4 s, crawl 35.0 s for 24 pages. Installation
283,960 KiB (about 277 MiB), checkout 124 MiB, source store 140 MiB;
Docker volumes are not counted. The crawl's evidence folder was 14 MiB, the
evidence run's 2.1 MiB.

Estimates for one set run, to be replaced by measurements in each set's PR:

| Part | Estimate |
| --- | --- |
| DDEV start and stop | about 17 s |
| Reinstall and recipes | 5 to 30 s, mostly the set's recipes |
| Smoke | about 5 s |
| Crawl of 24 base pages plus about 15 set pages | about 60 s |
| Lighthouse | skipped for sets; the base run has it |
| **Total** | **about 90 to 110 s per set** |

- **Disk:** no new installation per set. Evidence grows by about 20 MiB
  per set crawl (14 MiB for 24 pages today). With PR 3 keeping 7 sites,
  installations stay near 2 GiB.
  Evidence folders need their own retention rule, which PR 3 may not cover.
- **Snapshots:** if option B is ever used, they live inside the
  installation folder and go with it when PR 3 removes it.

### The daily schedule (PR 4)

The base run stays the default scheduled job. Sets join only when listed
in the schedule's own settings, never by default. Two shapes, for the owner
to choose:

- **All sets daily, one after another:** base 130 s plus four sets at about
  100 s each, under 10 minutes. Every set is compared commit to commit.
- **One set per day in rotation:** each set runs every four days on
  whatever commit is current. Shorter, but comparisons span several days of
  upstream changes.

Each set is a separate `run` invocation, so the run lock serialises them
and one failing set does not stop the next.

## 5. Order of work

One phase per PR, each verified before the next, after PRs 1 to 4 have
merged. Every phase runs `npm run test:unit`, keeps the root `drupal-core`
site untouched (checked after each run), and records times and disk in its
PR.

| Phase | Change | Verified by |
| --- | --- | --- |
| R0 | This plan (docs only). | Review. |
| R1 | Add the 15 Standard pages to the base crawl; re-record `crawl-installed.drupal-core.json`. | Two `run --latest --crawl` runs: the first records, the second passes with 0 new. PR 2's comparison reports the page-list change as a coverage change. |
| R2 | Recipe set machinery and the `authoring` set without content: `config/recipe-sets.yml`, `--set`, set digest in `state.json`, reset on set change, a lock per installation, record fields, set pages, its baseline. | Unit tests for set parsing, digests and the reset decision. Real runs: base, then `--set authoring` twice (records, then passes with 0 new), then base again, proving the reset works both ways. The set applies cleanly on Standard, twice. |
| R3 | Default content for `authoring`, with paths that do not depend on node ids. | Two runs on different commits find the same pages; the unpublished article is in the crawl. |
| R4 | `editorial` set. | As R2, plus a smoke pass, proving the Basic page form is unchanged. |
| R5 | Sets in the schedule, using the owner's choice of shape. | One scheduled invocation end to end, and its records. |
| R6 | `site-building` set. | As R2. |
| R7 | `multilingual` set. | As R2, plus no outbound requests during the recipe and the run. |
| R8 | Phase 7: `drupal-cms-project` handler, from the latest stable release, with its own baselines. | One install and run; the record names CMS's version and its installed core version. |
| R9 (optional) | CMS-on-`main` readiness probe. | Output matches a manual check of the same metadata. |

## Owner decisions

1. **Resetting the disposable site:** may a set change empty and reinstall
   the installation's database without a snapshot (option A)? Each reset
   would be noted in `run.json`. Or take a snapshot first?
2. **Name and place:** `config/recipe-sets.yml` with "recipe set", or the
   migration plan's `config/profiles/`?
3. **Schedule shape:** all sets daily, or one set per day in rotation?
4. **Drupal CMS:** add `drupal-cms-project` from the released template as
   a separate target after the core sets, and is the readiness probe
   wanted?
5. **Evidence retention per set**, if PR 3 covers only installations.

## Risks and unknowns

- **Applying on Standard:** the strict-config and optional-config traps
  may make a core recipe fail on top of Standard. If so, the set's fixture
  recipe brings the config itself.
- **Recipe time:** how long `media` and `locale` take to install inside
  DDEV has not been measured.
- **Default content:** whether the importer on `main` keeps URL aliases is
  unverified.
- **Crawl reach:** a crawl sees the page as loaded. Modals (Media Library,
  Field UI), uploads and validation errors need journeys (Phase 5).
- **Dark mode and forced colours:** several Core Lab issues need them,
  and the crawl does not emulate them yet.
- **Moving targets:** core test fixtures and Core Lab's recipes change
  without notice; this plan copies neither.

## Sources

- Upstream core `main`:
  [`c1024f1b532c`](https://git.drupalcode.org/project/drupal/-/commit/c1024f1b532c94993f5ea51dd87b80be5daba172),
  with the commits linked above, and
  [`79ce644453`](https://git.drupalcode.org/project/drupal/-/commit/79ce644453328d597d64b8581deaffd1fce93d50)
  (#3645568, `text_with_summary` and the Drupal 12 upgrade),
  [`721e3fd2e4`](https://git.drupalcode.org/project/drupal/-/commit/721e3fd2e44b8eaf498bb1ce0cd3b8aceca1b3ca)
  (#3548756),
  [`fa86f491c5`](https://git.drupalcode.org/project/drupal/-/commit/fa86f491c55391095ddf2ef7afba6b6e5c662bb5)
  (#3586211, Toolbar removed) and
  [`64a266aae4`](https://git.drupalcode.org/project/drupal/-/commit/64a266aae44e615bc389ef1a3b03780c6be1b9d1)
  (#3586217, Search removed).
- Drupal Core Lab:
  [`ea47040166`](https://github.com/mgifford/drupal-core-lab/tree/ea47040166573f07176797c39fadb505a15fdfb0),
  `recipes/` and `reports/issues/*/status.json`.
- Drupal CMS:
  [`drupal/cms` on Packagist](https://packagist.org/packages/drupal/cms)
  (2.3.2, source commit `33597396cf40` of
  [project/cms](https://git.drupalcode.org/project/cms));
  [project/drupal_cms](https://git.drupalcode.org/project/drupal_cms) `2.x`
  at `a156f155aa70`: `dev.composer.json`,
  `recipes/drupal_cms_site_template_base`, `recipes/drupal_cms_starter`,
  `recipes/drupal_cms_accessibility_tools`, `upgrade-status.ci.yml`;
  module metadata from `https://packages.drupal.org/files/packages/8/p2/drupal/<name>.json`,
  read 2026-12-23.
- This repository: [RUN.md](RUN.md), [PLAYWRIGHT.md](PLAYWRIGHT.md),
  [MIGRATION-PLAN.md](../architecture/MIGRATION-PLAN.md), AGENTS.md,
  `config/sources.yml`, `tests/playwright/lib/pages.ts`, and PR 1
  (`ea64d2dead`) for `crawl.mjs`, the crawl baseline and run records.
