# Manual Observatory run against upstream Drupal core

This is a minimal Phase 3 from
[MIGRATION-PLAN.md](../architecture/MIGRATION-PLAN.md). One command scans the
latest upstream Drupal core instead of this fork's modified checkout.
- **Manual unless you schedule it.** Owner decision D5 says scans run on
  the local machine. `daily` runs the full run and the cleanup, and
  `schedule` writes a launchd agent and a cron line for it, which you
  install yourself; nothing is installed automatically (see "Daily run and
  schedule"). The command is built to be called that way: no prompts,
  clear exit codes, new credentials every run, one run at a time, and
  recovery after an interrupted run.
- **Separate from the root site.** The DDEV site at the repository root
  serves this fork, which has edits to 26 upstream core files (owner
  decision D3). The run never uses, resets or reinstalls that site.

```bash
node scripts/drupal-test.mjs run --latest
```

## What a run does

| Stage | What happens | On failure |
| --- | --- | --- |
| `pin` | `sources checkout`: fetches and pins the branch tip, or `--ref <commit>`, and writes the provenance record ([SOURCES.md](SOURCES.md)). | INFRASTRUCTURE_ERROR, exit 4 (exit 2 for a dirty checkout) |
| `installation` | Creates, or reuses, `workspaces/installations/<source>/<commit>/`. It is a second Git worktree of the same commit, so the checkout itself stays clean. The stage writes the installation's own `.ddev/config.yaml`, and copies three helper files from this repository into dot folders, which the web server does not serve. | INFRASTRUCTURE_ERROR |
| `ddev-register` | Runs `ddev config --project-name=obs-<source>-<12 characters of the commit>` in the installation, then checks that `ddev describe` names the installation itself (see "Safety" below). | INFRASTRUCTURE_ERROR, exit 3 if `ddev` is missing |
| `ddev-start` | `ddev start <project>`, by name. | INFRASTRUCTURE_ERROR |
| `composer-install` | `ddev composer install --no-interaction` inside DDEV, using upstream's `composer.lock`. | INFRASTRUCTURE_ERROR |
| `site-install` | `ddev exec php .agents/scripts/site-install.php`. This is the repository's own install script, so it installs the Standard profile, not with `dr site:install`. Skipped when the installation's site is already installed. | INFRASTRUCTURE_ERROR |
| `fixtures` | Applies [`fixtures/recipes/observatory_smoke`](../../fixtures/recipes/observatory_smoke/recipe.yml) with upstream's `core/scripts/dr recipe:apply`. | INFRASTRUCTURE_ERROR |
| `test-account` | Creates or updates the account `observatory-test`, with the administrator role and a new random password (see "Test account"). | INFRASTRUCTURE_ERROR |
| `site-check` | Records the PHP version and expects HTTP 200 from `/user/login`. Checks that the installation is at the pinned commit and that no tracked file differs from it (Composer scaffolding could change one). | INFRASTRUCTURE_ERROR; a changed tracked file turns a pass into INCONCLUSIVE |
| `smoke` | `npm run test:smoke` with `DRUPAL_BASE_URL` set to the installation's site and `DRUPAL_SOURCE_DIR` set to the pinned checkout. | the suite's own status |
| `evidence` | `node tests/playwright/scripts/evidence.mjs run --provenance-record <the checkout's record>` ([observability README](../observability/README.md)). The manifest's `target.source.provenance_record` names the copy in the evidence folder. With `--lighthouse`, the evidence runner also runs Lighthouse (desktop, lab values only) after the tests, as `--lighthouse desktop`. | the manifest's status; a Lighthouse step that is not PASS makes a PASS INCONCLUSIVE |
| `crawl` | Only with `--crawl`. The multi-page axe crawl (`evidence.mjs run --tests tests/crawl`) against the installation's site, installed profile only. Upstream has no Drush, so the crawl reads the site's themes with `.observatory/site-state.php` (`DRUPAL_SITE_STATE_SCRIPT`) and changes nothing. It compares with `tests/playwright/baselines/axe/crawl-installed.<source>.json` (`CRAWL_BASELINE_TARGET`), not with the fork's `crawl-installed.json`. The run summary lists every planned page with its status, HTTP status and violation count, and the reason for any page not scanned (`suites.crawl.pages` in `run.json`). | the manifest's status: violations not in that baseline FAIL |
| `site-log` | `ddev exec php .observatory/site-log.php <time the suites started>`: Drupal log entries of warning severity and above logged during the suites, grouped by message, from the Database Logging module. Written to `site-log.json`. | never a test result (owner decision of 2026-12-22): counted and listed; a log that cannot be read is a warning |
| `ddev-stop` | `ddev stop <project>`. The database volume stays for the next run. | a note only |

After that, the run lists the upstream changes since the previous scanned
commit, as `sources updates --since` does. It measures the disk the run
used and writes the run record.

## Comparison and daily summary

Last, the run compares itself with the previous comparable run and writes
a short summary, `summary.md`, next to `run.json`
([`scripts/lib/run-compare.mjs`](../../scripts/lib/run-compare.mjs)). The
comparison is information only: the run's status stays as the tests set it.

- **Which run.** The latest earlier run of the same source with the same
  `--crawl` and `--lighthouse` options whose smoke suite ran. Runs with
  other options have other suites and pages, so they are not compared.
- **Suite statuses** that changed, including Lighthouse.
- **Smoke tests** that fail now and did not before, and those that failed
  before and passed now (a skipped or missing test is not counted as
  passing), from the two `playwright-results.json` copies.
- **Axe findings** of the evidence suite and of the crawl, through the
  evidence comparison (`tests/playwright/lib/evidence/compare.mjs`): new
  and resolved findings, violations and needs-review results alike,
  grouped by rule, page and result. Findings of a page that did not run
  this time are counted as not checked. Only the previous run is compared
  with, so a finding that comes back after it was resolved counts as new.
  When the two manifests are not comparable (another axe-core or browser
  version, say), the findings are counted as not comparable and the
  reason is noted.
- **Lab metrics** (Lighthouse timings, transfer bytes and request counts)
  that moved by at least 20% and by at least a floor for their unit: 50 ms,
  2 KB, 2 requests, or 0.02 for layout shift. Lab values from one machine
  are noisy; these thresholds are starting points (`METRIC_NOISE`).
  Modelled emissions follow from transfer bytes and are not compared again.
  Only comparable manifests are compared.
- **Drupal log messages** not in the previous run's list, with numbers
  ignored so that `/node/4` and `/node/5` count as one message, and the
  change in the error count. New messages are listed, never a failure.
  Each run's log summary keeps at most 25 groups, so on a busy log a
  message the previous run had but did not list can show as new.
- **Upstream commits** since the previous scanned commit, up to 10 listed.

A file one of the runs no longer has (its evidence manifest, say) becomes a
note in the comparison, not an error. The summary lists up to 10 finding
groups per suite and 20 metric changes; `comparison` in `run.json` has
them all.

**Cold and warm sites.** A run of a new commit installs a new site, whose
caches start empty; later runs of that commit reuse it. On 2026-12-23 the
Lighthouse speed index of `/user/login` was 676 ms on the first run of a
new installation and 290 ms on a later run of the same commit. A metric
change between a fresh and a reused installation may be this, not the
code: the summary states whether each run created or reused its
installation.

## Options, statuses and exit codes

| Option | Meaning |
| --- | --- |
| `--latest` | Fetch and pin the branch tip. This is the default. |
| `--ref <commit>` | Pin this commit instead. A commit missing from the local store must be the full 40-character SHA. |
| `--since <commit>` | List upstream changes since this commit. Without it, the run uses the commit of the newest earlier run whose smoke suite exercised a site (PASS, FAIL or INCONCLUSIVE). |
| `--offline` | Pin from the local store without fetching. The record then says the commit is not known to be the latest. |
| `--crawl` | Also run the multi-page axe crawl against the installation's site (stage `crawl`). |
| `--lighthouse` | Also run Lighthouse after the evidence suite. Needs the `lighthouse` package: `npm --prefix tests/playwright ci --ignore-scripts`. |
| `--json` | Print the run record as JSON. |
| `<source>` | A git source from `config/sources.yml`. The default is `drupal-core`. |

The run status is one of these:

- **PASS:** every suite passed.
- **FAIL:** a test failed.
- **INCONCLUSIVE:** tests were skipped or flaky, or the suites disagree. A
  pass also becomes INCONCLUSIVE if the served code differs from the pinned
  commit, or if the smoke run recorded a different commit.
- **SKIPPED** or **NOT_RUN:** nothing was tested.
- **INFRASTRUCTURE_ERROR:** a failed fetch, DDEV step, Composer install,
  site install, test account or site check. Later stages are recorded as
  NOT_RUN. An unexpected error in the command itself is also recorded this
  way, with exit 4. These failures are never reported as a pass.

Exit codes follow the other commands:

| Exit code | Meaning |
| --- | --- |
| 0 | PASS |
| 1 | any other test result |
| 2 | invalid usage or configuration, such as a bad `--ref` or a dirty checkout |
| 3 | a missing dependency, such as `ddev` |
| 4 | an infrastructure error, an interrupted run, or another run in progress |

## Static report

`report` writes a static report of every run of a source, from the run
records and the evidence manifests they name
([`scripts/lib/results-model.mjs`](../../scripts/lib/results-model.mjs),
[`scripts/lib/results-report.mjs`](../../scripts/lib/results-report.mjs)):

```bash
node scripts/drupal-test.mjs report
```

- `workspaces/report/<source>/index.html`: all runs, newest first, with
  status, commit, smoke counts, pages scanned, axe violations (and how many
  are not in the baseline), Lighthouse status, Drupal log errors and
  warnings, and the number of metric changes.
- `workspaces/report/<source>/runs/<run-id>.html`: one run in full. It
  shows the results, what changed since the previous run, the upstream
  commits, each page the crawl scanned (HTTP status, violations,
  needs-review elements, requests, bytes transferred, modelled CO2e), the
  axe findings grouped by page, rule and result, the Lighthouse lab values,
  the Drupal log entries and the stages.
- `workspaces/report/<source>/runs.json` and `runs/<run-id>.json`: the same
  data, machine-readable. Each run's file is its results model
  (`model_version` 1), the same model the Drupal results site imports.

The model leaves out axe HTML snippets and selectors (the manifests mark
them private because they can contain form tokens), screenshots and traces.
The test account's name becomes "[test account]" in stage details, notes and
log messages, and one-time login and reset links lose their token. When two
runs were not compared, or their findings were not comparable (another
axe-core or browser version, say), the page says "not compared" and names
the differences instead of listing no new findings. A run whose manifests
are gone still gets a page, from its record, marked incomplete. A run
whose `run.json` is missing, does not parse or cannot be turned into a page
is skipped and listed on the index and in `runs.json`; pages of runs not
written this time are removed. `daily` writes the report after each run.

The pages use semantic HTML (landmarks, captioned tables with header cells,
a skip link), work in light and dark mode, and scroll wide tables inside a
focusable region. On 2026-12-24 axe-core 4.14 (WCAG 2.2 A and AA plus best
practice) found no violations on the index and two run pages, in both
colour schemes.

## Results site

The same results can be read in Drupal itself: a long-lived DDEV site of
upstream Drupal, built from the Standard profile and the
[`observatory_results`](../../recipes/observatory_results/recipe.yml) recipe
([`scripts/lib/results-site.mjs`](../../scripts/lib/results-site.mjs)). It
is separate from the run installations, so report content never changes what
a scan measures, and `prune` never touches it: it lives at
`workspaces/results-site`, outside `workspaces/installations/`, and its
project is named `obs-results`.

```bash
node scripts/drupal-test.mjs results-site
node scripts/drupal-test.mjs publish
```

`results-site` creates the site on the branch tip, or starts it: it
registers and starts the DDEV project, runs Composer, installs Standard,
applies the recipe and rebuilds the router (`core/scripts/drupal
recipe:apply` does not, so new Views pages would answer 404). Whether to
install goes by the database, not only `.observatory/state.json`: an empty
database is installed, an unfinished install is emptied and installed again,
and an installed site whose state file was lost is kept. It refuses to
switch an existing site to another source. Ctrl-C stops the running ddev
command and frees the run lock; a PHP step already running inside the
container may still finish on its own. `publish` also checks the database
and refuses when the site was lost. The site answers at <https://obs-results.ddev.site>. Log in at `/user/login` as
admin / admin, the installer's local default; DDEV serves the site on this
computer only. `ddev exec php .observatory/login-link.php` in that folder
prints a one-time login link instead.

`publish` imports each run's results model (see "Static report": no axe
snippets, selectors or test account) through
[`scripts/observatory/import-results.php`](../../scripts/observatory/import-results.php):

- a run node per run (`observatory_run`), keyed by its run id, with the
  status, commit link, counts, a summary and a link to the previous run;
- a page node per scanned page (`observatory_page`), with HTTP status,
  violations, requests, bytes, modelled CO2e and Lighthouse values;
- a finding node per page, rule and result (`observatory_finding`), with
  impact, WCAG criteria, element count and whether it is new;
- an axe rule term per rule (vocabulary `observatory_axe_rule`) with its
  documentation link.

Each import replaces that run's pages and findings. A run already imported
with the same model is skipped (digests in `.observatory/state.json`); a
run is imported again when its model or the site's recipe changed, or when
its previous run has since been imported, so the link to it is set.
`--all` imports every run again. A failed import is listed, does not stop
the others, and is tried again next time. `publish` refuses while
`recipes/observatory_results` has changes the site does not have yet: run
`results-site` first. `daily` publishes after the
report once the results site exists; a publish failure is shown and never
changes its exit code.

The front page `/observatory` lists the runs, newest first.
`/observatory/findings` lists all findings with filters for result, impact,
new and suite. Each run shows its pages and findings in blocks, and each
page its findings. The recipe names the site and turns off the login form
Standard places in the content region.

The recipe's 100 config files are written by
[`scripts/observatory/results-recipe.mjs`](../../scripts/observatory/results-recipe.mjs)
from one list of fields; change it and run it rather than editing the
files. A unit test fails when the committed files are not what it writes.
The recipe is not strict (Views store cache metadata they compute on save,
which the files cannot hold), so applying it again only adds what is
missing. When the recipe changes, `results-site` therefore also imports its
changed files into the configuration the site has, through Drupal's
ConfigImporter, keeping each item's uuid
([`sync-recipe-config.php`](../../scripts/observatory/sync-recipe-config.php)).
It deletes nothing: a field removed from the recipe stays on the site. It
also puts back any file of the recipe that was changed on the site, so a
View edited in the Drupal UI returns to the recipe's version the next time
the recipe changes: make lasting changes in the generator. The
site holds nothing that the run records do not: to start over, delete the
project (`ddev delete --omit-snapshot obs-results`) and the worktree (`git
--git-dir=workspaces/sources/drupal-core worktree remove --force
workspaces/results-site`, from the repository root),
then run `results-site` and `publish --all`.

On 2026-12-29 `results-site` created the site on upstream `95f1a6204d4d`
and the recipe applied cleanly; `publish` imported the 9 local runs (440
nodes). axe-core 4.14 (WCAG 2.2 A and AA plus best practice) found no
violations on the runs list, a run, a page, a finding, an axe rule term and
the filtered findings list, in light and dark mode. On the unfiltered
findings list it found one `heading-order` violation: the pager's hidden
"Pagination" heading (`#pagination-heading`) follows the page title with no
level in between. That markup comes from Drupal core, not from this recipe;
it is a finding about Drupal, left as it is. axe could not decide the
contrast of table cells (needs review). At 320 CSS pixels the runs list and
a run page do not scroll sideways. Not checked: screen readers, keyboard
order and zoom by hand. Core's Views table has no row headers.

## Where things live

Everything is under gitignored folders, on the machine that ran the scan.
Owner decision D6 (b) keeps raw evidence there, outside Git. Publishing
sanitized summaries to `main` is later work; this command publishes
nothing.

| Path | What it is |
| --- | --- |
| `workspaces/installations/<source>/<commit>/` | The installation: the code at the pinned commit, `.ddev/`, `vendor/`, `sites/default/settings*.php`, and `.observatory/` (the test account, site state and site log scripts, the fixture recipe and `state.json`). One per commit, reused by later runs. |
| `workspaces/runs/<source>/<run-id>/run.json` | The run record: source and commit, installation, every stage with its status, duration and detail, the suite results (smoke, evidence and, with `--crawl`, crawl), the Drupal log summary, the upstream changes, disk use, and tool versions. |
| `workspaces/runs/<source>/<run-id>/*.log` | One log per command stage, and copies of `playwright-results.json` and `run-info.json`. |
| `workspaces/runs/<source>/<run-id>/summary.md` | The daily summary: results, what changed since the previous comparable run, and the upstream commits. The comparison itself is `comparison` in `run.json`. |
| `workspaces/runs/<source>/<run-id>/site-log.json` | The Drupal log summary for the run: counts per severity and the grouped messages, errors first: at most 25, and only as many as fit in 6000 bytes (`listed` of `groups`). Messages may hold paths inside the container. |
| `workspaces/state/run.lock` | Present while a run is in progress. |
| `workspaces/schedule/local.drupal-main-observatory.daily.plist` | The launchd agent `schedule` wrote, for you to copy into `~/Library/LaunchAgents/`. |
| `workspaces/logs/daily.log` | Output of scheduled `daily` runs, appended. Not rotated. |
| `workspaces/results-site/` | The results site: a worktree of upstream Drupal with `.ddev/` (project `obs-results`), `vendor/`, and `.observatory/` (the import, cache rebuild, config sync and login link scripts, a copy of the recipe, `state.json` with the published runs, and `logs/`). Kept until you remove it. |
| `workspaces/report/<source>/` | The static report: `index.html`, `runs.json`, and `runs/<run-id>.html` and `.json` for each run. Rewritten by `report` and `daily`. |
| `tests/playwright/reports/evidence/<run-id>/` | The evidence manifest, report and `source-provenance.json`. |

## Safety

**The root site is never touched.** In DDEV 1.25, a command run inside a
nested project that DDEV has not registered acts on the registered project
around it. Here, that would be the `drupal-core` site at the repository root
(`skipNestedProject` in DDEV's `pkg/ddevapp/nested_project.go`, v1.25.5).
So the run:

1. writes the installation's own `.ddev/config.yaml` first;
2. runs `ddev config` there, which acts on the closest config file and
   registers the installation as its own project. As a second line of
   defence, the run stops if any `.ddev/config.yaml` in a folder above the
   installation changed during that command;
3. stops with INFRASTRUCTURE_ERROR, before any other `ddev` command, unless
   `ddev describe -j` run in the installation names the installation's own
   folder and project;
4. starts and stops the project by name, and checks the target again after
   starting, before resetting a database and before stopping.

Unit tests cover both cases: DDEV resolving to the outer project, and
`ddev config` changing an outer config. In each case only `ddev config`
runs.

**One run at a time.** The run takes `workspaces/state/run.lock` before it
does anything else.
- If the process that holds it is still alive, the new run stops with exit
  4 and writes no record.
- A lock whose process no longer exists was left by an interrupted run. The
  new run replaces it and says so in its record.
- The process id decides, not the host name, which macOS changes with the
  network. So `workspaces/` must not be shared between machines.
- The takeover is atomic: the stale lock is renamed aside and checked. If
  another run took the lock first, the new run puts that lock back and
  stops.

The lock protects `tests/playwright/reports/`, which every Playwright
command shares. It does not stop someone from running `npm run test:smoke`
by hand at the same time, so don't.

**Interruptions.** SIGINT or SIGTERM stops the command in progress and its
process group (npm, Playwright, Chromium), records the run as
INFRASTRUCTURE_ERROR with the interrupted stage, frees the lock and exits
4. The DDEV project may still be running then. The next run repairs what
was left:
- It starts the project again and reruns `composer install`.
- If a site install started but never finished, it empties that
  installation's own database (`ddev mysql`, after the target check) and
  installs again.
- Re-applying the fixture recipe and resetting the test account are both
  safe to repeat.

## Test account

The run generates a new random password every time (18 random bytes,
base64url). It passes the password to the account script on standard input
and to Playwright in its environment, and does not print it.
- The account is `observatory-test` with the administrator role. It is
  never user 1.
- **Redaction.** After the suites, the run replaces the password with
  `[REDACTED]` in its own logs and copied reports, and in
  `tests/playwright/reports/playwright-results.json` and `run-info.json`.
  The record notes any file where it found the password. Unit tests check
  this.
- **Traces.** Playwright keeps a trace (a zip file) of a failed test, and
  that trace includes the values it typed. That run's password then stays
  on disk in `tests/playwright/reports/test-results/` (gitignored) until
  the next run rotates it.
- `site-install.php` still creates user 1 as `admin`/`admin`, as it does for
  the root site. The site is reachable only on this machine.

## What is installed

- **The Standard profile.** Upstream's Standard no longer creates content
  types (drupal.org #3587118), and the smoke suite creates a Basic page.
- **The `observatory_smoke` recipe.** It installs `node` and creates the
  Basic page and Article content types with `createIfNotExists` config
  actions: the smoke suite uses Basic page, and the axe crawl scans both
  add forms. They have no body or other fields. A reused site gets the
  recipe again when its files changed (`fixtures_digest` in
  `.observatory/state.json`).
- **The runtime.** The run reads the PHP and Node.js versions from the
  pinned commit's `core/composer.json` and `core/package.json`, using each
  constraint's lower bound. The database is fixed at MariaDB 11.8 and the
  project type at `drupal12`, as for the root site.
- **No tracing module.** Upstream has no `observatory_trace` module, so
  the evidence run records `server_tracing: disabled`.

## Pruning old installations

Each pinned commit gets its own installation and DDEV project, so they pile
up: on 2026-12-23 one took about 1.9 GB of web server image and 950 MB of
database image, plus its database volume and folder. `prune` removes all
but the most recently used:

```bash
node scripts/drupal-test.mjs prune
```

```bash
node scripts/drupal-test.mjs prune --yes
```

The first lists what it would keep and remove and changes nothing. The
second removes. `--keep <n>` changes how many stay (default 7, the owner's
choice of 2026-12-22). "Most recently used" is the latest run record naming
the installation, or when its state file last changed if no record does.

An installation is removed only when all of these hold: its folder is
`workspaces/installations/<source>/<commit>/` itself, not a symbolic link;
it is a Git worktree of `workspaces/sources/<source>` at that commit; and
its `.ddev/config.yaml` names the project `obs-<source>-<sha12>`. For each
one, in order:

1. `ddev delete --omit-snapshot --yes <project>`, by name, so the root site
   cannot be reached. It removes the containers, the database volume and the
   registration. If DDEV has that name registered at another folder (a
   worktree with its own copy of the same commit), nothing is done.
2. `docker volume rm` of any `<project>-mariadb` or
   `<project>_project_mutagen` volume left over, and `docker rmi` of any
   `ddev/ddev-*:v<version>-<project>-built` image. With DDEV 1.25.5,
   `ddev delete` already removed both volumes and both images (checked on
   2026-12-23), so this step only catches what an older or interrupted
   delete leaves.
3. `git --git-dir workspaces/sources/<source> worktree remove --force` of
   the folder.

The first failure stops that installation's removal, so a folder is never
deleted while its database may remain, and the command exits 4 (3 when
`ddev`, `docker` or `git` is missing). If `ddev list` gives output it cannot
read, nothing is removed. With `--yes`, `prune` holds the run lock, so it
cannot remove a site a run is using and refuses to start while a run is in
progress. A list takes no lock.

Never touched: the root `drupal-core` project, other DDEV projects, run
records and evidence. `obs-<source>-` projects registered outside this
checkout's `workspaces/installations/` (in another worktree, say) are listed
as "Not touched", for you to remove by hand when no longer needed. Folders
that fail the checks above are listed with the reason.

To remove one installation by hand, run the commands in steps 1 and 3 with
the project and folder named. To remove the pinned checkout as well, see
"Not covered yet" in [SOURCES.md](SOURCES.md).

## Daily run and schedule

`daily` is what a schedule runs:

```bash
node scripts/drupal-test.mjs daily
```

1. It checks that Docker answers (`docker info`, 30 seconds). If not, it
   prints why and exits 4 without a run (3 if `docker` is not found), so a
   morning when Docker Desktop is not running leaves one clear line in the
   log. The first line of each run's output gives its start time.
2. It runs `run --latest --crawl --lighthouse`: the full run against the
   branch tip, with its comparison and `summary.md`.
3. It runs `prune --yes --keep 7` (`--keep <n>` to change).
4. It writes the static report (`report`).
5. Once the results site exists, it publishes new runs to it (`publish`).

The exit code is the run's. A prune failure (a run holding the lock, say)
sets it only when the run itself passed. A report that cannot be written,
or a publish that fails, is shown in the output and never changes it. Log errors never fail it.

`schedule` writes a launchd agent for 06:00 every day (`--at HH:MM` for
another time) and prints the commands to install, check and remove it, and
the same job as a cron line:

```bash
node scripts/drupal-test.mjs schedule
```

It installs nothing and runs no `launchctl` or `crontab` command: copying
the file into `~/Library/LaunchAgents/` and running
`launchctl bootstrap gui/<uid> <file>` is yours to do. To stop the job,
`launchctl bootout gui/<uid>/local.drupal-main-observatory.daily` and delete
the file. `bootstrap` refuses a job that is already loaded, so remove the
old one before installing a new file.

Things to know about the job:

- **PATH.** launchd and cron start jobs with only the system folders on
  `PATH`. `schedule` records the folders where it finds `node`, `ddev`,
  `docker` and `git` now, and the absolute path of `node`. With nvm or
  Homebrew, that path names one Node version: after changing versions, run
  `schedule` again, remove the installed job and install the new file. It
  exits 3 and names any tool it cannot find.
- **Sleep.** If the Mac is asleep at 06:00, launchd runs the job when it
  wakes. If it is off, that day is skipped. cron skips the day in both
  cases.
- **Docker Desktop** has to be running. `daily` does not start it.
- **Log.** Output is appended to `workspaces/logs/daily.log`, which is not
  rotated. Each run's own records are under `workspaces/runs/` as usual.

## Not covered yet

- **Crawl baseline per source.** `crawl-installed.drupal-core.json` was
  recorded on 2026-12-23 from upstream `c1024f1b532c` (17 keys on 5 pages,
  none reviewed by a person). A run with `--crawl` and no
  `crawl-installed.<source>.json` fails the crawl with "No baseline file".
  Record one from a complete crawl with
  `CRAWL_BASELINE_TARGET=<source> node tests/playwright/scripts/crawl-baseline.mjs tests/playwright/reports/evidence/<run id>`,
  review it, and commit it.
- **Errors outside Drupal's log.** The `site-log` stage reads the Database
  Logging module only. A fatal error that stops Drupal before it can log,
  and browser console errors, are not recorded yet.
- **Fixed scope.** There are no profiles, no other recipe sets and no
  database snapshots per commit, lock digest and recipe set. Those are the
  rest of Phase 3.
- **Docker disk use is not counted.** The record measures the
  installation, the checkout and the source store with `du`; the database
  volume and images are not included.
- **Mutagen sync.** When `workspaces/` is inside the root project's folder
  (as in the main checkout), the root project's Mutagen sync also carries
  the installations. Excluding `workspaces/` there would change the root
  project's DDEV config, so this command does not do it.
- **`--since` uses the fetched tip.** With `--ref`, the upstream changes are
  still listed up to the last fetched branch tip, not up to the pinned
  commit.

## Verification

First verified on 2026-11-24 on a Mac Studio (10 CPUs, 8 GB for Docker),
with DDEV 1.25.5 (Mutagen), Docker 29.5.2, Node.js 22.21.1 and
Playwright 1.61.1. The command ran from a worktree of this repository,
inside the folder of the root `drupal-core` DDEV project. The run pinned
upstream `main` at `1dec2b8cc1968e12eb4e66fc41d1859036ad4d66` (Drupal
12.0-dev, PHP 8.5.12).

**Run 1:** `run --latest --since 92e5c3a304`, a fresh installation. PASS,
exit 0, 80.7 seconds in all.

| Stage | Time | Result |
| --- | --- | --- |
| pin (first clone of the store) | 17.7 s | checkout created |
| installation, ddev-register | 3.9 s | created, target check passed |
| ddev-start | 25.4 s | ok |
| composer-install | 8.6 s | ok. DDEV's Composer cache was already warm. |
| site-install, fixtures, test-account, site-check | 7.6 s | Standard and `observatory_smoke`; uid 2; HTTP 200 |
| smoke | 8.2 s | 5 of 5 passed |
| evidence | 3.4 s | PASS: tracing disabled. axe found no violations on `/admin/content`. It left 2 results needing review: `color-contrast`, where axe could not parse a CSS color and skipped the rule on that page, and `th-has-data-cells` on the Default Admin theme's duplicated sticky header table (drupal.org #3583518). |
| ddev-stop | 3.7 s | ok |

- **Disk:** installation 272 MB, checkout 124 MB, source store 119 MB.
  Docker volumes are not counted.
- **Upstream changes:** 16 commits and 111 files since `92e5c3a304`. The
  dependency manifests `composer.lock`, `core/composer.json`,
  `core/package.json` and `core/yarn.lock` changed; the runtime
  requirements did not.
- **Manifest:** `target.source.provenance_record` is
  `source-provenance.json` and `dirty` is false. `composer_lock_sha256`
  equals the digest of the upstream checkout's `composer.lock`. The checkout
  stayed clean, and no tracked file in the installation changed.

**Run 2:** `run` on the same commit, after `state.json` was edited to say
an install had started and not finished. PASS, exit 0, 44.3 seconds.
- It reused the checkout and the installation, and emptied the database
  with `ddev mysql` before installing again.
- It re-applied the fixture recipe and created the test account with a
  new password.
- It took run 1 as the previous scanned run (0 upstream commits since) and
  removed the lock at the end.

**Run 3:** `run` again, after the quality-gate fixes (process groups, the
outer-config guard, the HEAD check and redaction). PASS, exit 0, 37.0
seconds.
- The site and the fixture were reused, and the password was rotated.
- The run found no password to redact.
- The summary went to stdout and the progress to stderr.

After each run, the root `drupal-core` project was still `running (ok)` and
answered 200 on `/user/login`.

Not verified against a real site: a run refused because another run holds
the lock, and a run stopped by SIGINT or SIGTERM. Unit tests cover both,
with a real SIGTERM sent to a child process.
