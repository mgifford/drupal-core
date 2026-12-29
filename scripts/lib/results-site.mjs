/**
 * The results site: one long-lived DDEV site of upstream Drupal, separate
 * from the disposable run installations, that shows Observatory results as
 * Drupal content. Report content never goes into a site under test, so it
 * cannot change what a scan measures.
 *
 *   createResultsSite  creates (or starts) workspaces/results-site, installs
 *                      Standard and applies recipes/observatory_results
 *   publishResults     imports each run's results model as content
 *
 * The run records stay the source of truth: the site can be removed and
 * created again, and `publish --all` brings every run back. `prune` never
 * touches it: it lives outside workspaces/installations/ and its project is
 * named obs-results, not obs-<source>-<sha12>.
 */

import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { EXIT } from './exit-codes.mjs';
import { RUN_ID, runModel } from './results-model.mjs';
import {
  acquireRunLock, assertDdevTarget, captureSync, commandFailed, ddevConfigYaml, directoryDigest,
  execLogged, lastLine, outerDdevConfigs, readRunRecords, runtimeVersions, stopOnSignal,
} from './run.mjs';
import { SourceError, checkoutSource } from './sources.mjs';

export const RESULTS_PROJECT = 'obs-results';
export const RESULTS_RECIPE = 'observatory_results';

export function resultsSite(root) {
  const rel = path.join('workspaces', 'results-site');
  const dir = path.join(root, rel);
  return {
    dir,
    rel,
    name: RESULTS_PROJECT,
    baseUrl: `https://${RESULTS_PROJECT}.ddev.site`,
    statePath: path.join(dir, '.observatory', 'state.json'),
    logDir: path.join(dir, '.observatory', 'logs'),
  };
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  catch {
    return null;
  }
}

/** Written whole or not at all, so an interruption never leaves half a file. */
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(`${file}.tmp`, file);
}

/**
 * The last line of a command's output that is JSON and that accept() takes.
 * PHP may print notices before or after it, and lastLine() is cut to 300
 * characters, so neither the last line nor lastLine() will do.
 */
export function jsonLine(output, accept = () => true) {
  for (const line of String(output ?? '').split('\n').reverse()) {
    const text = line.trim();
    if (text.startsWith('[') || text.startsWith('{')) {
      try {
        const value = JSON.parse(text);
        if (accept(value)) {
          return value;
        }
      }
      catch {
        // Not JSON; keep looking.
      }
    }
  }
  return null;
}

/** The last line of output that is a whole number, or null. */
function numberLine(output) {
  const line = String(output ?? '').trim().split('\n').reverse().find((l) => /^\d+$/.test(l.trim()));
  return line === undefined ? null : Number(line.trim());
}

/**
 * Whether the results site's database holds a finished install, an
 * unfinished one or nothing. Drupal sets the install_time state value as the
 * very last step of installing. The state file alone cannot say: the
 * database may have been deleted, or the state file lost.
 */
async function databaseState(exec, site, env, logFile) {
  const query = (sql) => exec('ddev', ['mysql', '-N', '-B', '-e', sql], { cwd: site.dir, env, logFile });
  const tables = await query('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()');
  const count = numberLine(tables.output);
  if (tables.code !== 0 || count === null) {
    throw commandFailed('reading the results site database', tables);
  }
  if (count === 0) {
    return 'empty';
  }
  // Only an answer counts: a query that fails (the database restarting, say)
  // must never be taken for an unfinished install, which gets dropped.
  const kv = await query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'key_value'");
  const hasKeyValue = numberLine(kv.output);
  if (kv.code !== 0 || hasKeyValue === null) {
    throw commandFailed('reading the results site database', kv);
  }
  if (hasKeyValue === 0) {
    return 'partial';
  }
  const done = await query("SELECT COUNT(*) FROM key_value WHERE collection = 'state' AND name = 'install_time'");
  const finished = numberLine(done.output);
  if (done.code !== 0 || finished === null) {
    throw commandFailed('reading the results site database', done);
  }
  return finished > 0 ? 'installed' : 'partial';
}

function git(dir, args) {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 15 * 60000 });
  if (r.error?.code === 'ENOENT') {
    throw new SourceError('git: command not found', EXIT.DEPENDENCY);
  }
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
}

const real = (p) => {
  try {
    return fs.realpathSync(p);
  }
  catch {
    return path.resolve(p);
  }
};

/** True when the results site exists and its recipe has been applied. */
export function resultsSiteReady(root) {
  return Boolean(readJson(resultsSite(root).statePath)?.recipe_digest);
}

/**
 * Only a real folder that is a Git worktree with its own .ddev/config.yaml
 * naming obs-results counts as the results site.
 */
function checkExisting(site, sourceId) {
  const stat = fs.lstatSync(site.dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new SourceError(`${site.rel} is not a real folder; not touching it`, EXIT.CONFIG);
  }
  const top = git(site.dir, ['rev-parse', '--show-toplevel']);
  const head = git(site.dir, ['rev-parse', 'HEAD']);
  if (!top.ok || real(top.out) !== real(site.dir) || !/^[0-9a-f]{40}$/.test(head.out)) {
    throw new SourceError(`${site.rel} exists but is not a Git worktree of its own; not touching it. Move that folder aside, then run \`results-site\` again.`, EXIT.CONFIG);
  }
  const recovery = `If an earlier \`results-site\` stopped part way, remove the folder with \`git --git-dir=workspaces/sources/${sourceId} worktree remove --force ${site.rel}\` and run it again.`;
  const configText = fs.existsSync(path.join(site.dir, '.ddev', 'config.yaml')) ? fs.readFileSync(path.join(site.dir, '.ddev', 'config.yaml'), 'utf8') : '';
  if (!new RegExp(`^name: ${RESULTS_PROJECT}$`, 'm').test(configText)) {
    throw new SourceError(`${site.rel}/.ddev/config.yaml does not name the project ${RESULTS_PROJECT}; not touching it. ${recovery}`, EXIT.CONFIG);
  }
  return head.out;
}

function copyHelpers(root, site) {
  const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(site.dir, to), { recursive: true });
  copy('.agents/scripts/site-install.php', '.agents/scripts/site-install.php');
  copy('scripts/observatory/cache-rebuild.php', '.observatory/cache-rebuild.php');
  copy('scripts/observatory/sync-recipe-config.php', '.observatory/sync-recipe-config.php');
  copy('scripts/observatory/login-link.php', '.observatory/login-link.php');
  copy('scripts/observatory/import-results.php', '.observatory/import-results.php');
  fs.rmSync(path.join(site.dir, '.observatory', 'recipes', RESULTS_RECIPE), { recursive: true, force: true });
  copy(`recipes/${RESULTS_RECIPE}`, `.observatory/recipes/${RESULTS_RECIPE}`);
}

/**
 * Creates the results site, or starts it and brings its recipe up to date.
 * Holds the run lock throughout.
 */
export async function createResultsSite({ root, config, sourceId, offline = false }, deps = {}) {
  const exec = deps.exec ?? execLogged;
  const capture = deps.capture ?? captureSync;
  const say = deps.log ?? ((line) => process.stderr.write(`${line}\n`));
  const site = resultsSite(root);
  const lock = (deps.lock ?? acquireRunLock)(root, `results-site-${Date.now()}`);
  const unhook = (deps.onSignal ?? stopOnSignal)(() => lock.release());
  const ddevEnv = { ...process.env, DDEV_NONINTERACTIVE: 'true' };
  const logFile = (name) => path.join(site.logDir, `${name}.log`);
  const steps = [];
  const notes = [];
  const step = async (name, fn) => {
    say(`==> results-site: ${name}`);
    const detail = await fn();
    steps.push({ name, detail: detail ?? null });
  };
  try {
    let created = false;
    let commit;
    if (fs.existsSync(site.dir)) {
      commit = checkExisting(site, sourceId);
    }
    else {
      const pinned = checkoutSource(root, config, sourceId, { offline });
      const runtime = runtimeVersions(pinned.requirements);
      if (!runtime.php || !runtime.node) {
        throw new SourceError('cannot choose PHP and Node.js versions from the pinned requirements', EXIT.INFRASTRUCTURE);
      }
      commit = pinned.resolved_commit;
      fs.mkdirSync(path.dirname(site.dir), { recursive: true });
      const add = git(path.join(root, pinned.checkout), ['worktree', 'add', '--detach', site.dir, commit]);
      if (!add.ok) {
        throw new SourceError(`creating the results site failed: ${lastLine(add.err)}`, EXIT.INFRASTRUCTURE);
      }
      fs.mkdirSync(path.join(site.dir, '.ddev'), { recursive: true });
      fs.writeFileSync(path.join(site.dir, '.ddev', 'config.yaml'), ddevConfigYaml({
        name: RESULTS_PROJECT, sourceId, commit, ...runtime,
        comment: `# Generated by \`node scripts/drupal-test.mjs results-site\`: the long-lived\n# Observatory results site, ${sourceId} ${commit}. See docs/testing/RUN.md.\n`,
      }));
      created = true;
    }
    const state = readJson(site.statePath) ?? {};
    if (state.source && state.source !== sourceId) {
      throw new SourceError(`the results site was made from ${state.source}, not ${sourceId}; run \`results-site ${state.source}\`, or remove the site to make it from ${sourceId}`, EXIT.CONFIG);
    }
    state.source = sourceId;
    fs.mkdirSync(site.logDir, { recursive: true });
    copyHelpers(root, site);

    await step('ddev-register', async () => {
      const outer = outerDdevConfigs(site.dir);
      const r = await exec('ddev', ['config', `--project-name=${RESULTS_PROJECT}`], { cwd: site.dir, env: ddevEnv, logFile: logFile('ddev-register') });
      const changed = outer.filter(({ file, text }) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null) !== text).map(({ file }) => file);
      if (changed.length) {
        throw new SourceError(`ddev config changed ${changed.join(', ')}, outside the results site; stopping. Check that project before using it.`, EXIT.INFRASTRUCTURE);
      }
      if (r.code !== 0) {
        throw commandFailed('ddev config', r);
      }
      assertDdevTarget(capture, site);
    });
    await step('ddev-start', async () => {
      const r = await exec('ddev', ['start', RESULTS_PROJECT], { cwd: site.dir, env: ddevEnv, logFile: logFile('ddev-start') });
      if (r.code !== 0) {
        throw commandFailed('ddev start', r);
      }
      assertDdevTarget(capture, site);
    });
    if (!fs.existsSync(path.join(site.dir, 'vendor', 'autoload.php'))) {
      await step('composer-install', async () => {
        const r = await exec('ddev', ['composer', 'install', '--no-interaction', '--no-progress'], { cwd: site.dir, env: ddevEnv, logFile: logFile('composer-install') });
        if (r.code !== 0) {
          throw commandFailed('composer install', r);
        }
      });
    }
    // Go by the database, not the state file: either may have been lost.
    const db = await databaseState(exec, site, ddevEnv, logFile('site-install'));
    if (db === 'installed' && !state.site_installed_at) {
      notes.push('The database holds an installed site that state.json did not record; it was kept, and its runs will all be published again.');
      state.site_installed_at = new Date().toISOString();
      delete state.published;
    }
    if (db !== 'installed' && (state.site_installed_at || state.recipe_digest || state.published)) {
      notes.push(`The database is ${db === 'empty' ? 'empty' : 'an unfinished install'} although state.json records an installed site; it is installed again, and its runs will all be published again.`);
      delete state.site_installed_at;
      delete state.recipe_digest;
      delete state.published;
    }
    writeJson(site.statePath, state);
    const freshInstall = db !== 'installed';
    if (freshInstall) {
      await step('site-install', async () => {
        if (db === 'partial') {
          // An install stopped part way; start again from an empty database.
          assertDdevTarget(capture, site);
          const reset = await exec('ddev', ['mysql', '-e', 'DROP DATABASE IF EXISTS db; CREATE DATABASE db;'], { cwd: site.dir, env: ddevEnv, logFile: logFile('site-install') });
          if (reset.code !== 0) {
            throw commandFailed('resetting the incomplete install\'s database', reset);
          }
          notes.push('An earlier install did not finish; its database was emptied and the site installed again.');
        }
        const r = await exec('ddev', ['exec', 'php', '.agents/scripts/site-install.php'], { cwd: site.dir, env: ddevEnv, logFile: logFile('site-install') });
        if (r.code !== 0 || !/^installed$/m.test(r.output)) {
          throw commandFailed('site install', r);
        }
        state.site_installed_at = new Date().toISOString();
        state.commit = commit;
        writeJson(site.statePath, state);
        return 'Standard profile, user 1 is admin / admin';
      });
    }
    const digest = directoryDigest(path.join(site.dir, '.observatory', 'recipes', RESULTS_RECIPE));
    if (state.recipe_digest !== digest) {
      await step('recipe', async () => {
        const again = !freshInstall;
        const r = await exec('ddev', ['exec', 'php', 'core/scripts/dr', 'recipe:apply', '--no-interaction', `.observatory/recipes/${RESULTS_RECIPE}`], { cwd: site.dir, env: ddevEnv, logFile: logFile('recipe') });
        if (r.code !== 0) {
          throw commandFailed(`applying the ${RESULTS_RECIPE} recipe`, r);
        }
        // Applying again adds only what is missing; import the recipe's
        // changed files into the configuration the site has already.
        let updated = [];
        if (again) {
          const u = await exec('ddev', ['exec', 'php', '.observatory/sync-recipe-config.php', `.observatory/recipes/${RESULTS_RECIPE}/config`], { cwd: site.dir, env: ddevEnv, logFile: logFile('recipe') });
          updated = jsonLine(u.output, Array.isArray);
          if (u.code !== 0 || !updated) {
            throw commandFailed('updating the configuration the recipe changed', u);
          }
        }
        // The recipe command does not rebuild the router: without this the
        // new Views pages answer 404.
        const c = await exec('ddev', ['exec', 'php', '.observatory/cache-rebuild.php'], { cwd: site.dir, env: ddevEnv, logFile: logFile('recipe') });
        if (c.code !== 0) {
          throw commandFailed('rebuilding caches after the recipe', c);
        }
        state.recipe_digest = digest;
        writeJson(site.statePath, state);
        return again ? `${RESULTS_RECIPE} applied again; updated ${updated.length ? updated.join(', ') : 'nothing'}` : RESULTS_RECIPE;
      });
    }
    return { created, commit, base_url: site.baseUrl, path: site.rel, steps, notes, exit_code: EXIT.OK };
  }
  finally {
    unhook();
    lock.release();
  }
}

/**
 * What a run's import depends on: its model, the recipe the site has (a new
 * field needs every run imported again), and whether its previous run is in
 * the site (the link to it is set only then).
 */
const digestOf = (model, recipeDigest, previousLinked) => createHash('sha256')
  .update(JSON.stringify({ model, recipe: recipeDigest, previous_linked: previousLinked }))
  .digest('hex');

/**
 * Imports the results model of each run of a source into the results site:
 * runs not imported yet, or whose model changed since, or all with `all`.
 * Oldest first, so each run can point at the previous one. One failed run
 * does not stop the others.
 */
export async function publishResults({ root, sourceId, all = false }, deps = {}) {
  const exec = deps.exec ?? execLogged;
  const capture = deps.capture ?? captureSync;
  const site = resultsSite(root);
  if (!resultsSiteReady(root)) {
    throw new SourceError('there is no results site yet; create it with `node scripts/drupal-test.mjs results-site`', EXIT.CONFIG);
  }
  checkExisting(site, sourceId);
  const siteState = readJson(site.statePath);
  if (directoryDigest(path.join(root, 'recipes', RESULTS_RECIPE)) !== siteState.recipe_digest) {
    throw new SourceError(`recipes/${RESULTS_RECIPE} changed since the results site was last set up; run \`node scripts/drupal-test.mjs results-site\` first, so the importer finds the fields it fills`, EXIT.CONFIG);
  }
  const lock = (deps.lock ?? acquireRunLock)(root, `publish-${Date.now()}`);
  const unhook = (deps.onSignal ?? stopOnSignal)(() => lock.release());
  const ddevEnv = { ...process.env, DDEV_NONINTERACTIVE: 'true' };
  try {
    fs.mkdirSync(site.logDir, { recursive: true });
    fs.cpSync(path.join(root, 'scripts/observatory/import-results.php'), path.join(site.dir, '.observatory/import-results.php'));
    const start = await exec('ddev', ['start', RESULTS_PROJECT], { cwd: site.dir, env: ddevEnv, logFile: path.join(site.logDir, 'ddev-start.log') });
    if (start.code !== 0) {
      throw commandFailed('ddev start', start);
    }
    assertDdevTarget(capture, site);
    const db = await databaseState(exec, site, ddevEnv, path.join(site.logDir, 'publish.log'));
    if (db !== 'installed') {
      throw new SourceError(`the results site's database is ${db === 'empty' ? 'empty' : 'an unfinished install'}; run \`node scripts/drupal-test.mjs results-site\` to install it again, then publish`, EXIT.CONFIG);
    }

    const state = readJson(site.statePath) ?? {};
    state.published ??= {};
    const records = (deps.records ?? readRunRecords(root, sourceId))
      .filter((r) => RUN_ID.test(r?.run_id ?? ''))
      .sort((a, b) => (a.started_at ?? '').localeCompare(b.started_at ?? ''));
    const published = [];
    const failed = [];
    let unchanged = 0;
    const importDir = path.join(site.dir, '.observatory', 'import');
    fs.mkdirSync(importDir, { recursive: true });
    for (const record of records) {
      let model;
      try {
        model = runModel(record, root);
      }
      catch (error) {
        failed.push({ run_id: record.run_id, detail: `the results model could not be built: ${error.message}` });
        continue;
      }
      const previous = model.comparison?.previous_run_id ?? null;
      const digest = digestOf(model, state.recipe_digest, Boolean(previous && state.published[previous]));
      if (!all && state.published[model.run_id] === digest) {
        unchanged++;
        continue;
      }
      // An import that stops part way leaves the run incomplete; forget it
      // first, so the next publish tries it again.
      delete state.published[model.run_id];
      writeJson(site.statePath, state);
      const rel = `.observatory/import/${model.run_id}.json`;
      fs.writeFileSync(path.join(site.dir, rel), JSON.stringify(model));
      const r = await exec('ddev', ['exec', 'php', '.observatory/import-results.php', rel], { cwd: site.dir, env: ddevEnv, logFile: path.join(site.logDir, 'publish.log') });
      fs.rmSync(path.join(site.dir, rel), { force: true });
      const result = jsonLine(r.output, (v) => v?.run_id === model.run_id);
      if (r.code !== 0 || !result) {
        failed.push({ run_id: model.run_id, detail: r.error?.code === 'ENOENT' ? 'ddev: command not found' : lastLine(r.output) || `exit ${r.code}` });
        continue;
      }
      state.published[model.run_id] = digest;
      writeJson(site.statePath, state);
      published.push(result);
    }
    const missing = failed.some((f) => f.detail === 'ddev: command not found');
    return {
      base_url: site.baseUrl,
      published,
      unchanged,
      failed,
      exit_code: missing ? EXIT.DEPENDENCY : (failed.length ? EXIT.INFRASTRUCTURE : EXIT.OK),
    };
  }
  finally {
    unhook();
    lock.release();
  }
}

export function formatResultsSite(result) {
  const lines = [`Results site ${result.created ? 'created' : 'ready'}: ${result.base_url} (${result.path}, Drupal ${result.commit.slice(0, 12)})`];
  for (const s of result.steps) {
    lines.push(`  ${s.name}${s.detail ? `: ${s.detail}` : ''}`);
  }
  for (const n of result.notes) {
    lines.push(`Note: ${n}`);
  }
  lines.push(
    'Import the runs with: node scripts/drupal-test.mjs publish',
    `Log in at ${result.base_url}/user/login as admin / admin (the site is served on this computer only).`,
  );
  return lines.join('\n');
}

export function formatPublish(result) {
  const lines = [`Published ${result.published.length} runs to ${result.base_url}/observatory (${result.unchanged} unchanged)`];
  for (const p of result.published) {
    lines.push(`  ${p.run_id}: node ${p.run_nid}, ${p.pages} pages, ${p.findings} findings`);
  }
  for (const f of result.failed) {
    lines.push(`  ${f.run_id} FAILED: ${f.detail}`);
  }
  return lines.join('\n');
}
