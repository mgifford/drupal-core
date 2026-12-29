#!/usr/bin/env node
/**
 * Entry point for the Drupal testing engine.
 *
 * Only implemented commands are listed. See docs/architecture/MIGRATION-PLAN.md
 * for the commands planned in later phases.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT, collectChecks, exitCodeFor, formatReport } from './lib/doctor.mjs';
import {
  SourceError,
  checkoutSource,
  fetchSource,
  loadConfig,
  sourceStatus,
  sourceUpdates,
} from './lib/sources.mjs';
import { formatRunSummary, runObservatory } from './lib/run.mjs';
import { DEFAULT_KEEP, formatPrune, pruneInstallations } from './lib/retention.mjs';
import { DEFAULT_TIME, formatSchedule, runDaily, writeSchedule } from './lib/daily.mjs';
import { formatStaticReport, writeReport } from './lib/results-report.mjs';
import { createResultsSite, formatPublish, formatResultsSite, publishResults } from './lib/results-site.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const USAGE = `Usage: node scripts/drupal-test.mjs <command> [options]

Commands:
  doctor [--json]          Check this machine and repository for what the
                           tests need. Read-only.
  sources <subcommand>     Fetch, pin and inspect upstream code
                           (list, fetch, checkout, status, updates).
  run [--latest]           Pin upstream, build a disposable DDEV site of
                           that commit and run the smoke suite against it.
  prune [--keep <n>]       List, or with --yes remove, run installations
                           beyond the most recently used.
  daily                    Check Docker, run --latest --crawl --lighthouse,
                           prune --yes, then write the report. What the
                           schedule runs.
  report                   Write the static HTML report and JSON index of
                           all runs under workspaces/report/.
  results-site             Create or start the Drupal results site
                           (obs-results) with the observatory_results recipe.
  publish [--all]          Import runs into the results site as content.
  schedule [--at HH:MM]    Write a launchd agent file and a cron line for
                           daily runs. Installs nothing.

Options:
  -h, --help               Show help for the tool or a command.

Exit codes:
  0  ok
  1  test failure
  2  invalid configuration or usage
  3  missing or incompatible dependency
  4  infrastructure unavailable (network, Docker, DDEV, the site)
`;

const DOCTOR_USAGE = `Usage: node scripts/drupal-test.mjs doctor [--json]

Checks Node.js, npm, Git, the Playwright package and browser, host PHP and
Composer, Docker, DDEV, disk space, the source registry, the test runner
config, the site at DRUPAL_BASE_URL (default https://drupal-core.ddev.site),
the test account variables and the Playwright MCP config. Changes nothing.

  --json   Print the results as JSON instead of text.
`;

const SOURCES_USAGE = `Usage: node scripts/drupal-test.mjs sources <subcommand> [options]

Sources are defined in config/sources.yml. Git sources are fetched into a
bare, blobless store under workspaces/sources/ and checked out per commit
under workspaces/checkouts/. See docs/testing/SOURCES.md.

Subcommands:
  list [--json]
      Show the configured sources. Fails if the config is invalid.
  fetch [<source>] [--json]
      Clone or fetch the source's branch. Never changes existing checkouts.
  checkout [<source>] [--ref <branch|commit>] [--offline] [--json]
      Pin a commit and create (or reuse) a checkout of it, with a
      provenance record. Without --ref, fetches and pins the branch tip.
      --offline pins from the local store without fetching; the record then
      says the commit is not known to be the latest.
  status [<source>] [--remote] [--json]
      Show fetch history and checkouts. --remote also asks the remote for
      its newest commit, without downloading anything.
  updates [<source>] [--since <commit>] [--json]
      List upstream commits, changed areas, dependency manifests and
      runtime requirement changes between --since (default: the newest
      checkout) and the last fetched tip.

<source> defaults to defaults.source in config/sources.yml.
`;

const PRUNE_USAGE = `Usage: node scripts/drupal-test.mjs prune [<source>] [--keep <n>] [--yes] [--json]

Lists the installations \`run\` made under workspaces/installations/<source>/
and which would be removed: all but the <n> most recently used (default
${DEFAULT_KEEP}). With --yes it removes them: \`ddev delete\` of each project by name
(containers, database volume, registration), volumes and built images left
with that project's exact name, then the folder and its Git worktree entry.
Only real folders that are worktrees of the source store at their commit,
with the matching obs-<source>-<sha12> DDEV project, are touched. The root
DDEV project and obs- projects elsewhere are never touched; the latter are
listed. Run records and evidence are kept. With --yes it holds the run lock.
See docs/testing/RUN.md.

  --keep <n>   How many installations to keep, at least 1 (default ${DEFAULT_KEEP}).
  --yes        Remove them. Without it, nothing is changed.
  --json       Print the result as JSON.
`;

const DAILY_USAGE = `Usage: node scripts/drupal-test.mjs daily [<source>] [--keep <n>] [--json]

What the daily schedule runs. Checks that Docker answers (exit 4 without a
run if not, 3 if docker is not found), then runs \`run --latest --crawl --lighthouse\`, then
\`prune --yes --keep <n>\` (default ${DEFAULT_KEEP}), then writes the static report
(see \`report\`), then, once the results site exists, \`publish\`. The exit
code is the run's; a prune failure sets it only when the run passed, and a
report or publish failure never does. Each run writes its
own run.json and summary.md. See docs/testing/RUN.md.

  --keep <n>   Installations to keep after the run (default ${DEFAULT_KEEP}).
  --json       Print the result as JSON.
`;

const REPORT_USAGE = `Usage: node scripts/drupal-test.mjs report [<source>] [--json]

Writes the static report of every run of <source> from its run records and
evidence manifests: workspaces/report/<source>/index.html (all runs),
runs.json (the same list, machine-readable), and runs/<run>.html and
runs/<run>.json for each run. Axe HTML snippets and selectors are left out.
Nothing outside workspaces/report/<source>/ is changed. \`daily\` runs it after
each run. See docs/testing/RUN.md.

  --json       Print the result as JSON.
`;

const RESULTS_SITE_USAGE = `Usage: node scripts/drupal-test.mjs results-site [<source>] [--offline] [--json]

Creates the Drupal results site, or starts it: a long-lived DDEV site of
upstream <source> at workspaces/results-site (project obs-results), with the
Standard profile and recipes/observatory_results, which adds the Observatory
run, page and finding content types, their Views at /observatory and
/observatory/findings, and blocks on each run and page. It is separate from
the run installations, so its content never changes what a scan measures,
and \`prune\` never touches it. Log in as admin / admin, the installer's
local default; DDEV serves the site on this computer only. Holds the run
lock. See docs/testing/RUN.md.

  --offline    Do not fetch upstream; use the last fetched branch tip.
  --json       Print the result as JSON.
`;

const PUBLISH_USAGE = `Usage: node scripts/drupal-test.mjs publish [<source>] [--all] [--json]

Imports each run of <source> into the results site as content: the results
model the static report uses (snippets, selectors and the test account left
out). Runs already imported with the same model are skipped; --all imports
every run again. Each import replaces that run's pages and findings. A
failed run does not stop the others. \`daily\` publishes after each run once
the results site exists. Holds the run lock. See docs/testing/RUN.md.

  --all        Import every run again.
  --json       Print the result as JSON.
`;

const SCHEDULE_USAGE = `Usage: node scripts/drupal-test.mjs schedule [<source>] [--at HH:MM] [--json]

Writes workspaces/schedule/local.drupal-main-observatory.daily.plist, a
launchd agent that runs \`daily\` every day at --at (default ${DEFAULT_TIME}), and prints
the commands to install, check and remove it, plus the same job as a cron
line. It installs nothing and runs no launchctl or crontab command: that is
yours to do (decision D5). The job gets the current folders of node, ddev,
docker and git on its PATH; after moving any of them (changing Node versions
with nvm or Homebrew, say), run \`schedule\` again, remove the installed job
and install the new file. See docs/testing/RUN.md.

  --at HH:MM   Time of day, 24-hour clock (default ${DEFAULT_TIME}).
  --json       Print the result as JSON.
`;

const RUN_USAGE = `Usage: node scripts/drupal-test.mjs run [<source>] [--latest | --ref <commit>]
                                     [--since <commit>] [--offline] [--crawl]
                                     [--lighthouse] [--json]

Pins a commit of a git source, builds a disposable installation of it under
workspaces/installations/ with its own DDEV project, installs the Standard
profile with .agents/scripts/site-install.php, creates a test account with a
new random password, runs \`npm run test:smoke\` and the evidence runner
against that site, stops it, and lists the upstream changes since the
previous scanned run. For scheduled runs, see \`daily\` and \`schedule\`.
The DDEV project at the repository root is never used. See
docs/testing/RUN.md.

  --latest           Fetch and pin the branch tip (the default).
  --ref <commit>     Pin this commit instead.
  --since <commit>   List upstream changes since this commit instead of the
                     commit of the previous scanned run.
  --offline          Pin from the local store without fetching.
  --crawl            Also run the multi-page axe crawl against the site,
                     compared with baselines/axe/crawl-installed.<source>.json.
  --lighthouse       Also run Lighthouse (desktop, lab values only) after
                     the evidence suite. Needs the lighthouse package in
                     tests/playwright.
  --json             Print the run record as JSON.

Every run also records Drupal log entries of warning severity and above
logged during the suites. They are counted, never a test result.

The run status is PASS, FAIL, INCONCLUSIVE, SKIPPED, NOT_RUN or
INFRASTRUCTURE_ERROR. A failed fetch, DDEV start, Composer install, site
install or site check is INFRASTRUCTURE_ERROR, never a pass.

Exit codes: 0 PASS; 1 any other test result; 2 invalid usage or
configuration; 3 missing dependency; 4 infrastructure error.
`;

/** Parses flags and --name value pairs. Throws on anything unknown. */
function parseArgs(args, { flags = [], values = [] }) {
  const options = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (flags.includes(arg)) {
      options[arg.slice(2)] = true;
    }
    else if (values.includes(arg)) {
      if (i + 1 >= args.length || args[i + 1].startsWith('-')) {
        throw new SourceError(`${arg} needs a value`, EXIT.CONFIG);
      }
      options[arg.slice(2)] = args[++i];
    }
    else if (arg.startsWith('-')) {
      throw new SourceError(`unknown option: ${arg}`, EXIT.CONFIG);
    }
    else {
      positional.push(arg);
    }
  }
  if (positional.length > 1) {
    throw new SourceError(`unexpected arguments: ${positional.slice(1).join(' ')}`, EXIT.CONFIG);
  }
  return { options, source: positional[0] };
}

function doctor(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(DOCTOR_USAGE);
    return EXIT.OK;
  }
  const unknown = args.filter((a) => a !== '--json');
  if (unknown.length) {
    process.stderr.write(`Unknown option: ${unknown.join(' ')}\n\n${DOCTOR_USAGE}`);
    return EXIT.CONFIG;
  }
  const results = collectChecks({ root: ROOT, env: process.env });
  const code = exitCodeFor(results);
  if (args.includes('--json')) {
    process.stdout.write(JSON.stringify({ exit_code: code, checks: results }, null, 2) + '\n');
  }
  else {
    process.stdout.write(formatReport(results) + '\n');
  }
  return code;
}

const short = (sha) => (sha ? sha.slice(0, 12) : 'none');

const TEXT = {
  list(config) {
    return Object.entries(config.sources).map(([id, s]) => (s.type === 'git'
      ? `${id}${id === config.defaults?.source ? ' (default)' : ''}: git ${s.url} branch ${s.branch} -> ${s.directory}`
      : `${id}: ${s.type} ${s.package} (${s.version_policy}); handled from Phase 7`)).join('\n');
  },
  fetch(r) {
    const change = r.previous === null ? 'first fetch'
      : r.advanced ? `${r.new_commits} new commit(s) since ${short(r.previous)}`
        : 'no new commits';
    return `${r.source}: ${r.branch} is at ${r.commit} (${change})`;
  },
  checkout(r) {
    const lines = [
      `${r.reused ? 'Reused' : 'Created'} ${r.checkout}`,
      `  commit:    ${r.resolved_commit} (requested ${r.requested_ref})`,
      `  latest:    ${r.is_latest_known ? 'yes, fetched just now' : r.fetch.offline ? 'not checked (offline)' : 'not claimed'}`,
    ];
    if (r.fetch.attempted && !r.fetch.ok) {
      lines.push(`  fetch:     FAILED ${r.fetch.error}`);
    }
    const q = r.requirements;
    lines.push(q
      ? `  requires:  php ${q.php ?? '?'}, node ${q.node ?? '?'}, yarn ${q.package_manager ?? q.yarn ?? '?'}, composer-runtime-api ${q.composer_runtime_api ?? '?'}`
      : '  requires:  unknown (requirement files not readable)');
    lines.push(`  record:    ${r.checkout}.json`);
    return lines.join('\n');
  },
  status(list) {
    return list.map((s) => {
      if (s.type !== 'git') {
        return `${s.source}: ${s.type}, ${s.note}`;
      }
      const lines = [`${s.source} (${s.branch}): store ${s.store ?? 'not fetched yet'}`];
      if (s.last_success) {
        lines.push(`  last fetch ok:   ${s.last_success.at} at ${short(s.last_success.commit)}`);
      }
      if (s.last_attempt && !s.last_attempt.ok) {
        lines.push(`  last fetch FAILED: ${s.last_attempt.at}: ${s.last_attempt.error}`);
      }
      if (s.remote) {
        lines.push(s.remote.ok
          ? `  remote tip:      ${short(s.remote.tip)}${s.remote.newer_than_fetched ? ' (newer than fetched; run sources fetch)' : ' (same as fetched)'}`
          : `  remote check FAILED: ${s.remote.error}`);
      }
      for (const c of s.checkouts) {
        const flag = !c.present ? ' missing' : c.broken ? ' BROKEN (not a checkout)' : c.dirty ? ' DIRTY' : '';
        lines.push(`  checkout ${short(c.commit)} (${c.requested_ref}, ${c.created_at})${flag}`);
      }
      return lines.join('\n');
    }).join('\n');
  },
  updates(u) {
    const lines = [
      `${u.source}: ${u.commit_count} commit(s) from ${short(u.since)} (${u.since_from}) to ${short(u.tip)} (fetched ${u.tip_fetched_at ?? 'unknown'})`,
    ];
    if (!u.linear) {
      lines.push('  note: the base is not an ancestor of the tip; history was rewritten or diverged');
    }
    for (const c of u.commits.slice(0, 20)) {
      lines.push(`  ${short(c.commit)} ${c.subject}`);
    }
    if (u.commit_count > 20) {
      lines.push(`  ... ${u.commit_count - 20} more (use --json for all)`);
    }
    lines.push(`  ${u.changed_file_count} file(s) changed; busiest areas:`);
    for (const a of u.changed_areas) {
      lines.push(`    ${a.area}: ${a.files}`);
    }
    lines.push(`  dependency manifests changed: ${u.manifest_changes.length ? u.manifest_changes.join(', ') : 'none'}`);
    lines.push(u.requirement_changes === null
      ? '  runtime requirements: unknown (files not readable)'
      : `  runtime requirements changed: ${u.requirement_changes.length ? u.requirement_changes.map((c) => `${c.field} ${c.before} -> ${c.after}`).join('; ') : 'none'}`);
    return lines.join('\n');
  },
};

function sources(args) {
  const [sub, ...rest] = args;
  if (!sub || sub === '-h' || sub === '--help') {
    process.stdout.write(SOURCES_USAGE);
    return sub ? EXIT.OK : EXIT.CONFIG;
  }
  if (rest.includes('-h') || rest.includes('--help')) {
    process.stdout.write(SOURCES_USAGE);
    return EXIT.OK;
  }
  const specs = {
    list: { flags: ['--json'] },
    fetch: { flags: ['--json'] },
    checkout: { flags: ['--json', '--offline'], values: ['--ref'] },
    status: { flags: ['--json', '--remote'] },
    updates: { flags: ['--json'], values: ['--since'] },
  };
  if (!specs[sub]) {
    throw new SourceError(`unknown sources subcommand: ${sub}\n\n${SOURCES_USAGE}`, EXIT.CONFIG);
  }
  const { options, source } = parseArgs(rest, specs[sub]);
  const config = loadConfig(ROOT);
  const id = source ?? config.defaults?.source;
  let result;
  if (sub === 'list') {
    result = config;
  }
  else if (sub === 'fetch') {
    process.stderr.write(`Fetching ${id}; the first fetch can take a few minutes...\n`);
    result = fetchSource(ROOT, config, id);
  }
  else if (sub === 'checkout') {
    result = checkoutSource(ROOT, config, id, { ref: options.ref, offline: Boolean(options.offline) });
  }
  else if (sub === 'status') {
    result = sourceStatus(ROOT, config, source, { remote: Boolean(options.remote) });
  }
  else {
    result = sourceUpdates(ROOT, config, id, { since: options.since });
  }
  process.stdout.write((options.json ? JSON.stringify(result, null, 2) : TEXT[sub](result)) + '\n');
  return EXIT.OK;
}

async function run(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(RUN_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json', '--offline', '--latest', '--crawl', '--lighthouse'], values: ['--ref', '--since'] });
  if (options.latest && options.ref) {
    throw new SourceError('use either --latest or --ref, not both', EXIT.CONFIG);
  }
  for (const name of ['ref', 'since']) {
    if (options[name] && !/^[0-9a-f]{7,40}$/.test(options[name])) {
      throw new SourceError(`--${name} must be a commit SHA`, EXIT.CONFIG);
    }
  }
  const config = loadConfig(ROOT);
  const id = source ?? config.defaults?.source;
  if (config.sources[id]?.type !== 'git') {
    throw new SourceError(Object.hasOwn(config.sources, id ?? '') ? `"${id}" is a ${config.sources[id].type} source; run supports git sources only` : `unknown source "${id}"; see \`sources list\``, EXIT.CONFIG);
  }
  const record = await runObservatory({ root: ROOT, config, sourceId: id, ref: options.ref ?? null, offline: Boolean(options.offline), since: options.since ?? null, crawl: Boolean(options.crawl), lighthouse: Boolean(options.lighthouse) });
  if (options.json) {
    process.stdout.write(JSON.stringify(record, null, 2) + '\n');
  }
  else {
    process.stdout.write(`\n${formatRunSummary(record)}\n`);
    if (record.updates) {
      process.stdout.write(`\nUpstream changes since ${short(record.since.commit)} (${record.since.from}):\n${TEXT.updates(record.updates)}\n`);
    }
  }
  return record.exit_code;
}

function prune(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(PRUNE_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json', '--yes'], values: ['--keep'] });
  const keep = options.keep === undefined ? DEFAULT_KEEP : (/^\d+$/.test(options.keep) ? Number(options.keep) : NaN);
  const config = loadConfig(ROOT);
  const id = source ?? config.defaults?.source;
  if (config.sources[id]?.type !== 'git') {
    throw new SourceError(`unknown or non-git source "${id}"; see \`sources list\``, EXIT.CONFIG);
  }
  const result = pruneInstallations({ root: ROOT, config, sourceId: id, keep, yes: Boolean(options.yes) });
  process.stdout.write((options.json ? JSON.stringify(result, null, 2) : formatPrune(result)) + '\n');
  return result.exit_code;
}

function gitSourceId(source) {
  const config = loadConfig(ROOT);
  const id = source ?? config.defaults?.source;
  if (config.sources[id]?.type !== 'git') {
    throw new SourceError(`unknown or non-git source "${id}"; see \`sources list\``, EXIT.CONFIG);
  }
  return { config, id };
}

async function daily(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(DAILY_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json'], values: ['--keep'] });
  const keep = options.keep === undefined ? DEFAULT_KEEP : (/^\d+$/.test(options.keep) ? Number(options.keep) : NaN);
  if (!Number.isInteger(keep) || keep < 1) {
    throw new SourceError('--keep must be a whole number of at least 1', EXIT.CONFIG);
  }
  const { config, id } = gitSourceId(source);
  if (!options.json) {
    // First, so the appended log is dated even if the run stops early.
    process.stdout.write(`\nDaily Observatory run of ${id}, started ${new Date().toISOString()}\n`);
  }
  const result = await runDaily({ root: ROOT, config, sourceId: id, keep });
  if (options.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    return result.exit_code;
  }
  const out = [];
  if (!result.docker.ok) {
    out.push(result.exit_code === EXIT.DEPENDENCY
      ? 'docker was not found on PATH; no run today. Run `schedule` again after installing it.'
      : `Docker did not answer (${result.docker.detail || 'no detail'}); no run today. Start Docker Desktop, or run \`daily\` by hand later.`);
  }
  if (result.record) {
    out.push('', formatRunSummary(result.record));
    if (result.record.updates) {
      out.push('', `Upstream changes since ${short(result.record.since.commit)} (${result.record.since.from}):`, TEXT.updates(result.record.updates));
    }
  }
  if (result.prune) {
    out.push('', formatPrune(result.prune));
  }
  if (result.prune_error) {
    out.push('', `Prune did not run: ${result.prune_error.message}`);
  }
  if (result.report) {
    out.push('', formatStaticReport(result.report));
  }
  if (result.report_error) {
    out.push('', `The static report was not written: ${result.report_error.message}`);
    if (result.report_error.stack) {
      out.push(result.report_error.stack);
    }
  }
  if (result.publish) {
    out.push('', formatPublish(result.publish));
  }
  if (result.publish_error) {
    out.push('', `The run was not published to the results site: ${result.publish_error.message}`);
    if (result.publish_error.stack) {
      out.push(result.publish_error.stack);
    }
  }
  out.push('', `Daily run finished ${new Date().toISOString()}, exit ${result.exit_code}`, '');
  process.stdout.write(out.join('\n') + '\n');
  return result.exit_code;
}

function report(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(REPORT_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json'], values: [] });
  const { id } = gitSourceId(source);
  const result = writeReport(ROOT, id);
  process.stdout.write((options.json ? JSON.stringify(result, null, 2) : formatStaticReport(result)) + '\n');
  return EXIT.OK;
}

async function resultsSiteCommand(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(RESULTS_SITE_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json', '--offline'], values: [] });
  const { config, id } = gitSourceId(source);
  const result = await createResultsSite({ root: ROOT, config, sourceId: id, offline: Boolean(options.offline) });
  process.stdout.write((options.json ? JSON.stringify(result, null, 2) : formatResultsSite(result)) + '\n');
  return result.exit_code;
}

async function publish(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(PUBLISH_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json', '--all'], values: [] });
  const { id } = gitSourceId(source);
  const result = await publishResults({ root: ROOT, sourceId: id, all: Boolean(options.all) });
  process.stdout.write((options.json ? JSON.stringify(result, null, 2) : formatPublish(result)) + '\n');
  return result.exit_code;
}

/** The first executable called `name` on PATH, or null. */
function findOnPath(name) {
  for (const dir of (process.env.PATH ?? '').split(path.delimiter).filter((d) => path.isAbsolute(d))) {
    const file = path.join(dir, name);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (fs.statSync(file).isFile()) {
        return file;
      }
    }
    catch {
      // Not here.
    }
  }
  return null;
}

function schedule(args) {
  if (args.includes('-h') || args.includes('--help')) {
    process.stdout.write(SCHEDULE_USAGE);
    return EXIT.OK;
  }
  const { options, source } = parseArgs(args, { flags: ['--json'], values: ['--at'] });
  const { config, id } = gitSourceId(source);
  const result = writeSchedule({
    root: ROOT,
    nodePath: process.execPath,
    found: { node: process.execPath, ddev: findOnPath('ddev'), docker: findOnPath('docker'), git: findOnPath('git') },
    at: options.at ?? DEFAULT_TIME,
    sourceId: id === config.defaults?.source ? null : id,
    uid: process.getuid?.() ?? '$(id -u)',
  });
  process.stdout.write((options.json ? JSON.stringify(result, null, 2) : formatSchedule(result)) + '\n');
  return result.missing.length ? EXIT.DEPENDENCY : EXIT.OK;
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === '-h' || command === '--help' || command === 'help') {
    process.stdout.write(USAGE);
    process.exitCode = EXIT.OK;
  }
  else if (command === 'doctor') {
    process.exitCode = doctor(args);
  }
  else if (command === 'sources') {
    process.exitCode = sources(args);
  }
  else if (command === 'run') {
    process.exitCode = await run(args);
  }
  else if (command === 'prune') {
    process.exitCode = prune(args);
  }
  else if (command === 'daily') {
    process.exitCode = await daily(args);
  }
  else if (command === 'schedule') {
    process.exitCode = schedule(args);
  }
  else if (command === 'report') {
    process.exitCode = report(args);
  }
  else if (command === 'results-site') {
    process.exitCode = await resultsSiteCommand(args);
  }
  else if (command === 'publish') {
    process.exitCode = await publish(args);
  }
  else {
    process.stderr.write(`${command ? `Unknown command: ${command}\n\n` : ''}${USAGE}`);
    process.exitCode = EXIT.CONFIG;
  }
}
catch (error) {
  if (!(error instanceof SourceError)) {
    throw error;
  }
  process.stderr.write(`Error: ${error.message}\n`);
  process.exitCode = error.code;
}
