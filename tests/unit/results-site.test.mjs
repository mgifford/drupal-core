/**
 * Unit tests for scripts/lib/results-site.mjs, the publish step of daily, and
 * the generated observatory_results recipe. ddev, the lock and the run
 * records are fakes; the results site is a Git repository in a temporary
 * folder.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { EXIT } from '../../scripts/lib/exit-codes.mjs';
import { SourceError } from '../../scripts/lib/sources.mjs';
import { runDaily } from '../../scripts/lib/daily.mjs';
import { createResultsSite, formatPublish, formatResultsSite, jsonLine, publishResults, resultsSite, resultsSiteReady } from '../../scripts/lib/results-site.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CLI = path.join(REPO, 'scripts', 'drupal-test.mjs');
const HELPERS = [
  '.agents/scripts/site-install.php',
  'scripts/observatory/cache-rebuild.php',
  'scripts/observatory/sync-recipe-config.php',
  'scripts/observatory/login-link.php',
  'scripts/observatory/import-results.php',
];

function git(dir, ...args) {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

/** A root with the helper files and recipe, and a results site worktree. */
function fixture(t, { project = 'obs-results', worktree = true } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'results-site-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const rel of HELPERS) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.copyFileSync(path.join(REPO, rel), path.join(root, rel));
  }
  fs.cpSync(path.join(REPO, 'recipes', 'observatory_results'), path.join(root, 'recipes', 'observatory_results'), { recursive: true });
  const site = resultsSite(root);
  fs.mkdirSync(path.join(site.dir, '.ddev'), { recursive: true });
  fs.writeFileSync(path.join(site.dir, '.ddev', 'config.yaml'), `name: ${project}\ntype: drupal\n`);
  fs.writeFileSync(path.join(site.dir, 'index.php'), '<?php\n');
  if (worktree) {
    git(site.dir, 'init', '-q');
    git(site.dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'core');
  }
  // The fake database, shared by every fake ddev of this site.
  site.db = { state: 'empty' };
  return { root, site };
}

/** Fake ddev: answers each command and records the calls. */
function fakeDdev(site, { installOutput = 'installed\n', sync = '["views.view.observatory_runs"]', syncCode = 0, importCode = () => 0, importTail = '' } = {}) {
  const calls = [];
  const exec = async (cmd, args, opts) => {
    calls.push([cmd, ...args]);
    const a = args.join(' ');
    if (a.startsWith('composer install')) {
      fs.mkdirSync(path.join(site.dir, 'vendor'), { recursive: true });
      fs.writeFileSync(path.join(site.dir, 'vendor', 'autoload.php'), '<?php\n');
    }
    if (a.includes("table_name = 'key_value'")) {
      return site.db.failKeyValue ? { code: 1, output: 'ERROR 2013: Lost connection\n', error: null } : { code: 0, output: site.db.state === 'empty' ? '0\n' : '1\n', error: null };
    }
    if (a.includes('information_schema.tables')) {
      return { code: 0, output: site.db.state === 'empty' ? '0\n' : '87\n', error: null };
    }
    if (a.includes("name = 'install_time'")) {
      return { code: 0, output: site.db.state === 'installed' ? '1\n' : '0\n', error: null };
    }
    if (a.startsWith('mysql -e DROP DATABASE')) {
      site.db.state = 'empty';
    }
    if (a === 'exec php .agents/scripts/site-install.php') {
      site.db.state = /^installed$/m.test(installOutput) ? 'installed' : 'partial';
      return { code: 0, output: installOutput, error: null };
    }
    if (a.startsWith('exec php .observatory/sync-recipe-config.php')) {
      return { code: syncCode, output: `${sync}\n`, error: null };
    }
    if (a.startsWith('exec php .observatory/import-results.php')) {
      const rel = args[3];
      const model = JSON.parse(fs.readFileSync(path.join(opts.cwd, rel), 'utf8'));
      const code = importCode(model.run_id);
      return code === 0
        ? { code, output: `noise\n${JSON.stringify({ run_id: model.run_id, run_nid: 7, pages: model.pages.length, findings: 0, rules_created: 0 })}\n${importTail}`, error: null }
        : { code, output: 'PHP Fatal error: boom\n', error: null };
    }
    return { code: 0, output: '', error: null };
  };
  const capture = (cmd, args) => {
    calls.push([cmd, ...args]);
    return { code: 0, stdout: JSON.stringify({ level: 'info', msg: 'table', raw: { approot: site.dir, name: 'obs-results', status: 'running' } }), stderr: '', error: null };
  };
  let released = 0;
  const lock = () => ({ release: () => { released++; } });
  return { calls, exec, capture, lock, released: () => released, log: () => {}, onSignal: () => () => {} };
}

const opts = (root) => ({ root, config: {}, sourceId: 'drupal-core' });
const names = (calls) => calls.filter((c) => c[1] !== 'describe').map((c) => c.slice(1, 4).join(' '));

test('results-site sets up an existing worktree: register, start, composer, install, recipe; then only what changed', async (t) => {
  const { root, site } = fixture(t);
  const ddev = fakeDdev(site);
  const first = await createResultsSite(opts(root), ddev);
  assert.deepEqual(first.steps.map((s) => s.name), ['ddev-register', 'ddev-start', 'composer-install', 'site-install', 'recipe']);
  assert.match(first.steps[3].detail, /admin \/ admin/);
  assert.equal(first.created, false);
  assert.equal(first.exit_code, EXIT.OK);
  assert.ok(!names(ddev.calls).some((c) => c.includes('admin-password')), 'no password rotation: the local default stays');
  assert.ok(names(ddev.calls).includes('exec php .observatory/cache-rebuild.php'), 'routes are rebuilt after the recipe');
  assert.ok(!names(ddev.calls).some((c) => c.includes('sync-recipe-config')), 'a first apply needs no sync');
  for (const f of ['cache-rebuild.php', 'sync-recipe-config.php', 'login-link.php', 'import-results.php', 'recipes/observatory_results/recipe.yml']) {
    assert.ok(fs.existsSync(path.join(site.dir, '.observatory', f)), f);
  }
  assert.ok(resultsSiteReady(root));
  assert.equal(ddev.released(), 1);
  assert.match(formatResultsSite(first), /admin \/ admin/);

  const again = fakeDdev(site);
  const second = await createResultsSite(opts(root), again);
  assert.deepEqual(second.steps.map((s) => s.name), ['ddev-register', 'ddev-start'], 'nothing to install, recipe unchanged');

  fs.appendFileSync(path.join(root, 'recipes', 'observatory_results', 'recipe.yml'), '# changed\n');
  const changed = fakeDdev(site);
  const third = await createResultsSite(opts(root), changed);
  assert.deepEqual(third.steps.map((s) => s.name), ['ddev-register', 'ddev-start', 'recipe']);
  assert.match(third.steps[2].detail, /applied again; updated views\.view\.observatory_runs/);
  const order = names(changed.calls);
  assert.ok(order.indexOf('exec php .observatory/sync-recipe-config.php') > order.indexOf('exec php core/scripts/dr'), 'the sync runs after the recipe');
});

test('results-site refuses a folder that is not its own worktree or names another project', async (t) => {
  const plain = fixture(t, { worktree: false });
  // Inside a temporary folder that is not a repository, git finds no worktree.
  await assert.rejects(createResultsSite(opts(plain.root), fakeDdev(plain.site)), (e) => e instanceof SourceError && e.code === EXIT.CONFIG && /not a Git worktree/.test(e.message));
  const other = fixture(t, { project: 'my-real-site' });
  const ddev = fakeDdev(other.site);
  await assert.rejects(createResultsSite(opts(other.root), ddev), /does not name the project obs-results/);
  assert.deepEqual(names(ddev.calls), [], 'no ddev command ran');
  assert.equal(ddev.released(), 1, 'the lock is released on failure');
});

test('an install that stopped part way is started again from an empty database', async (t) => {
  const { root, site } = fixture(t);
  const first = fakeDdev(site);
  await assert.rejects(createResultsSite(opts(root), fakeDdev(site, { installOutput: 'Error: no\n' })), /site install failed/);
  assert.ok(!resultsSiteReady(root));
  assert.ok(!names(first.calls).some((c) => c.startsWith('mysql -e DROP')), 'an empty database is never dropped');
  const ddev = fakeDdev(site);
  const result = await createResultsSite(opts(root), ddev);
  assert.ok(names(ddev.calls).some((c) => c.startsWith('mysql -e DROP DATABASE')));
  assert.match(result.notes.join(' '), /did not finish/);
  assert.ok(resultsSiteReady(root));
});

test('the database, not state.json, decides whether to install', async (t) => {
  const { root, site } = fixture(t);
  await createResultsSite(opts(root), fakeDdev(site));
  // The database was deleted (ddev delete) but the worktree and state stayed.
  site.db.state = 'empty';
  const lost = fakeDdev(site);
  const again = await createResultsSite(opts(root), lost);
  assert.deepEqual(again.steps.map((s) => s.name), ['ddev-register', 'ddev-start', 'site-install', 'recipe']);
  assert.match(again.notes.join(' '), /database is empty/);
  assert.ok(!names(lost.calls).some((c) => c.startsWith('mysql -e DROP')));
  assert.ok(!names(lost.calls).some((c) => c.includes('sync-recipe-config')), 'a fresh install needs no sync');

  // state.json was lost but the site is installed: keep it, never drop it.
  fs.rmSync(site.statePath);
  const kept = fakeDdev(site);
  const result = await createResultsSite(opts(root), kept);
  assert.ok(!result.steps.some((s) => s.name === 'site-install'));
  assert.ok(!names(kept.calls).some((c) => c.startsWith('mysql -e DROP')));
  assert.match(result.notes.join(' '), /state\.json did not record/);
  assert.ok(names(kept.calls).some((c) => c.includes('sync-recipe-config')), 'an existing site gets the config sync');
});

test('a long list of updated configuration is read whole, and a failed sync leaves the recipe to be applied again', async (t) => {
  const { root, site } = fixture(t);
  await createResultsSite(opts(root), fakeDdev(site));
  const before = JSON.parse(fs.readFileSync(site.statePath, 'utf8')).recipe_digest;
  const many = fs.readdirSync(path.join(REPO, 'recipes', 'observatory_results', 'config')).slice(0, 12).map((f) => f.replace(/\.yml$/, ''));
  assert.ok(JSON.stringify(many).length > 300);
  fs.appendFileSync(path.join(root, 'recipes', 'observatory_results', 'recipe.yml'), '# changed\n');
  await assert.rejects(createResultsSite(opts(root), fakeDdev(site, { syncCode: 1 })), /updating the configuration the recipe changed failed/);
  assert.equal(JSON.parse(fs.readFileSync(site.statePath, 'utf8')).recipe_digest, before, 'the recipe is not marked applied');
  const result = await createResultsSite(opts(root), fakeDdev(site, { sync: `PHP Deprecated: x\n${JSON.stringify(many)}\nPHP Notice: y` }));
  assert.match(result.steps.find((s) => s.name === 'recipe').detail, new RegExp(`updated ${many[0]}.*${many[11]}`));
});

test('a database query that fails stops results-site and publish, and never drops anything', async (t) => {
  const { root, site } = await readySite(t);
  site.db.failKeyValue = true;
  const ddev = fakeDdev(site);
  await assert.rejects(createResultsSite(opts(root), ddev), /reading the results site database failed/);
  assert.ok(!names(ddev.calls).some((c) => c.startsWith('mysql -e DROP')));
  await assert.rejects(publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records: [] }), /reading the results site database failed/);
});

test('publish refuses when the database lost the site', async (t) => {
  const { root, site } = await readySite(t);
  site.db.state = 'empty';
  const ddev = fakeDdev(site);
  await assert.rejects(publishResults({ root, sourceId: 'drupal-core' }, { ...ddev, records: [record('run-20261223T000000Z-aaaaaaaa', '2026-12-23T00:00:00.000Z')] }), (e) => e.code === EXIT.CONFIG && /database is empty/.test(e.message));
  assert.ok(!ddev.calls.some((c) => c.includes('.observatory/import-results.php')));
});

test('results-site stops when ddev config changes a project config above the site', async (t) => {
  const { root, site } = fixture(t);
  fs.mkdirSync(path.join(root, '.ddev'));
  fs.writeFileSync(path.join(root, '.ddev', 'config.yaml'), 'name: outer\n');
  const ddev = fakeDdev(site);
  const exec = async (cmd, args, o) => {
    if (args[0] === 'config') {
      fs.appendFileSync(path.join(root, '.ddev', 'config.yaml'), 'changed: true\n');
    }
    return ddev.exec(cmd, args, o);
  };
  await assert.rejects(createResultsSite(opts(root), { ...ddev, exec }), /outside the results site/);
  assert.deepEqual(names(ddev.calls), ['config --project-name=obs-results'], 'nothing ran after ddev config');
});

test('results-site keeps the source it was made from', async (t) => {
  const { root, site } = fixture(t);
  await createResultsSite(opts(root), fakeDdev(site));
  await assert.rejects(createResultsSite({ ...opts(root), sourceId: 'drupal-cms' }, fakeDdev(site)), (e) => e.code === EXIT.CONFIG && /made from drupal-core, not drupal-cms/.test(e.message));
});

test('jsonLine finds the last JSON line that fits, past notices and beyond 300 characters', () => {
  const long = JSON.stringify(Array.from({ length: 40 }, (_, i) => `views.view.v${i}`));
  assert.deepEqual(jsonLine(`a\n${long}\nPHP Notice: z\n`, Array.isArray), JSON.parse(long));
  assert.deepEqual(jsonLine('{"run_id":"x"}\n{"other":1}\n', (v) => v.run_id === 'x'), { run_id: 'x' });
  assert.equal(jsonLine('nothing here\n{broken'), null);
});

function record(id, started, extra = {}) {
  return {
    run_id: id, status: 'PASS', exit_code: 0, started_at: started, completed_at: started, duration_ms: 1000,
    source: { id: 'drupal-core', commit: '1dcb7e44552c1ec7a357d9afdc393daec9a9e1e7' },
    installation: { test_account: 'observatory-test' },
    stages: [{ name: 'test-account', status: 'ok', duration_ms: 1, detail: 'observatory-test (uid 2), password rotated' }],
    suites: {}, notes: [], ...extra,
  };
}

async function readySite(t) {
  const fx = fixture(t);
  await createResultsSite(opts(fx.root), fakeDdev(fx.site));
  return fx;
}

test('publish imports new runs oldest first, skips unchanged ones, and --all imports every run again', async (t) => {
  const { root, site } = await readySite(t);
  const records = [
    record('run-20261224T000000Z-bbbbbbbb', '2026-12-24T00:00:00.000Z'),
    record('run-20261223T000000Z-aaaaaaaa', '2026-12-23T00:00:00.000Z'),
    record('not-a-run-id', '2026-12-25T00:00:00.000Z'),
  ];
  const ddev = fakeDdev(site);
  const first = await publishResults({ root, sourceId: 'drupal-core' }, { ...ddev, records });
  assert.deepEqual(first.published.map((p) => p.run_id), ['run-20261223T000000Z-aaaaaaaa', 'run-20261224T000000Z-bbbbbbbb']);
  assert.equal(first.exit_code, EXIT.OK);
  const imports = ddev.calls.filter((c) => c[3] === '.observatory/import-results.php');
  assert.equal(imports.length, 2, 'the record with a bad run id is left out');
  assert.deepEqual(fs.readdirSync(path.join(site.dir, '.observatory', 'import')), [], 'model files are removed after import');
  assert.match(formatPublish(first), /Published 2 runs .*\/observatory \(0 unchanged\)/);

  const second = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records });
  assert.deepEqual([second.published.length, second.unchanged], [0, 2]);
  const all = await publishResults({ root, sourceId: 'drupal-core', all: true }, { ...fakeDdev(site), records });
  assert.equal(all.published.length, 2);
});

test('the model handed to the importer leaves out the test account', async (t) => {
  const { root, site } = await readySite(t);
  let seen = '';
  const ddev = fakeDdev(site);
  const exec = async (cmd, args, o) => {
    if (args[2] === '.observatory/import-results.php') {
      seen = fs.readFileSync(path.join(o.cwd, args[3]), 'utf8');
    }
    return ddev.exec(cmd, args, o);
  };
  await publishResults({ root, sourceId: 'drupal-core' }, { ...ddev, exec, records: [record('run-20261223T000000Z-aaaaaaaa', '2026-12-23T00:00:00.000Z')] });
  assert.ok(seen.includes('run-20261223T000000Z-aaaaaaaa'));
  assert.ok(!seen.includes('observatory-test'));
});

test('one failed import does not stop the others and is not marked published', async (t) => {
  const { root, site } = await readySite(t);
  const records = [record('run-20261223T000000Z-aaaaaaaa', '2026-12-23T00:00:00.000Z'), record('run-20261224T000000Z-bbbbbbbb', '2026-12-24T00:00:00.000Z')];
  const ddev = fakeDdev(site, { importCode: (id) => (id.endsWith('aaaaaaaa') ? 1 : 0) });
  const result = await publishResults({ root, sourceId: 'drupal-core' }, { ...ddev, records });
  assert.deepEqual(result.failed.map((f) => f.run_id), ['run-20261223T000000Z-aaaaaaaa']);
  assert.match(result.failed[0].detail, /boom/);
  assert.deepEqual(result.published.map((p) => p.run_id), ['run-20261224T000000Z-bbbbbbbb']);
  assert.equal(result.exit_code, EXIT.INFRASTRUCTURE);
  const retry = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records });
  assert.deepEqual(retry.published.map((p) => p.run_id), ['run-20261223T000000Z-aaaaaaaa'], 'the failed run is tried again');
});

test('an --all import that fails is tried again by the next publish', async (t) => {
  const { root, site } = await readySite(t);
  const records = [record('run-20261223T000000Z-aaaaaaaa', '2026-12-23T00:00:00.000Z')];
  await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records });
  const broken = await publishResults({ root, sourceId: 'drupal-core', all: true }, { ...fakeDdev(site, { importCode: () => 255 }), records });
  assert.equal(broken.failed.length, 1);
  const next = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records });
  assert.deepEqual(next.published.map((p) => p.run_id), ['run-20261223T000000Z-aaaaaaaa']);
});

test('a notice printed after the importer result does not fail the import', async (t) => {
  const { root, site } = await readySite(t);
  const result = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site, { importTail: 'PHP Deprecated: something at shutdown\n' }), records: [record('run-20261223T000000Z-aaaaaaaa', '2026-12-23T00:00:00.000Z')] });
  assert.equal(result.published.length, 1);
  assert.equal(result.exit_code, EXIT.OK);
});

test('a run is imported again once its previous run is in the site, so the link is set', async (t) => {
  const { root, site } = await readySite(t);
  const a = 'run-20261223T000000Z-aaaaaaaa';
  const b = 'run-20261224T000000Z-bbbbbbbb';
  const records = [record(a, '2026-12-23T00:00:00.000Z'), record(b, '2026-12-24T00:00:00.000Z', { comparison: { previous_run_id: a } })];
  const first = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site, { importCode: (id) => (id === a ? 1 : 0) }), records });
  assert.deepEqual(first.published.map((p) => p.run_id), [b]);
  const second = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records });
  assert.deepEqual(second.published.map((p) => p.run_id), [a, b]);
  const third = await publishResults({ root, sourceId: 'drupal-core' }, { ...fakeDdev(site), records });
  assert.deepEqual([third.published.length, third.unchanged], [0, 2]);
});

test('publish refuses while the recipe has changes the site does not have yet', async (t) => {
  const { root, site } = await readySite(t);
  fs.appendFileSync(path.join(root, 'recipes', 'observatory_results', 'recipe.yml'), '# new field\n');
  const ddev = fakeDdev(site);
  await assert.rejects(publishResults({ root, sourceId: 'drupal-core' }, { ...ddev, records: [] }), (e) => e.code === EXIT.CONFIG && /run `node scripts\/drupal-test.mjs results-site` first/.test(e.message));
  assert.deepEqual(ddev.calls, []);
});

test('publish without a results site says how to create one', async (t) => {
  const { root, site } = fixture(t);
  const ddev = fakeDdev(site);
  await assert.rejects(publishResults({ root, sourceId: 'drupal-core' }, { ...ddev, records: [] }), (e) => e.code === EXIT.CONFIG && /results-site/.test(e.message));
  assert.deepEqual(ddev.calls, []);
});

test('daily publishes after the report when the results site exists, and a failure never changes the exit code', async () => {
  const seen = [];
  const base = {
    capture: () => ({ code: 0, stdout: '29.1.0\n', stderr: '', error: null }),
    run: async () => ({ exit_code: EXIT.OK }),
    prune: () => ({ exit_code: EXIT.OK }),
    report: () => { seen.push('report'); return { runs: 1 }; },
  };
  const ok = await runDaily({ root: '/r', config: {}, sourceId: 'drupal-core' }, { ...base, siteReady: () => true, publish: async (o) => { seen.push(['publish', o.root, o.sourceId]); return { published: [], unchanged: 0, failed: [], exit_code: EXIT.OK }; } });
  assert.deepEqual(seen, ['report', ['publish', '/r', 'drupal-core']]);
  assert.equal(ok.publish.exit_code, EXIT.OK);

  const failed = await runDaily({ root: '/r', config: {}, sourceId: 'drupal-core' }, { ...base, siteReady: () => true, publish: async () => { throw new SourceError('ddev: command not found', EXIT.DEPENDENCY); } });
  assert.equal(failed.exit_code, EXIT.OK);
  assert.deepEqual(failed.publish_error, { message: 'ddev: command not found', stack: null });
  const bug = await runDaily({ root: '/r', config: {}, sourceId: 'drupal-core' }, { ...base, siteReady: () => true, publish: async () => { throw new TypeError('x is undefined'); } });
  assert.match(bug.publish_error.stack, /TypeError/, 'a bug keeps its stack');

  let called = false;
  const none = await runDaily({ root: '/r', config: {}, sourceId: 'drupal-core' }, { ...base, siteReady: () => false, publish: async () => { called = true; } });
  assert.equal(called, false);
  assert.equal(none.publish, null);
});

test('the committed recipe config is what the generator writes', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-out-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const r = spawnSync(process.execPath, [path.join(REPO, 'scripts', 'observatory', 'results-recipe.mjs'), out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const committed = path.join(REPO, 'recipes', 'observatory_results', 'config');
  assert.deepEqual(fs.readdirSync(out).sort(), fs.readdirSync(committed).sort());
  for (const f of fs.readdirSync(out)) {
    assert.equal(fs.readFileSync(path.join(out, f), 'utf8'), fs.readFileSync(path.join(committed, f), 'utf8'), `${f} is out of date: run node scripts/observatory/results-recipe.mjs`);
  }
});

test('every field the importer fills has storage in the recipe, and every config dependency is in it', () => {
  const config = path.join(REPO, 'recipes', 'observatory_results', 'config');
  const php = fs.readFileSync(path.join(REPO, 'scripts', 'observatory', 'import-results.php'), 'utf8');
  const used = new Set(php.match(/field_obs_[a-z0-9_]+/g));
  assert.ok(used.size > 30);
  for (const name of used) {
    const storage = name === 'field_obs_rule_url' ? `field.storage.taxonomy_term.${name}.yml` : `field.storage.node.${name}.yml`;
    assert.ok(fs.existsSync(path.join(config, storage)), `${name} has no field storage in the recipe`);
  }
  // Each config dependency of a generated file is another generated file, or
  // configuration Standard or a module provides.
  const files = new Set(fs.readdirSync(config).map((f) => f.replace(/\.yml$/, '')));
  for (const f of files) {
    const data = yaml.load(fs.readFileSync(path.join(config, `${f}.yml`), 'utf8'));
    for (const dep of data.dependencies?.config ?? []) {
      assert.ok(files.has(dep), `${f} depends on ${dep}, which the recipe does not hold`);
    }
  }
  const recipe = yaml.load(fs.readFileSync(path.join(REPO, 'recipes', 'observatory_results', 'recipe.yml'), 'utf8'));
  assert.equal(recipe.config.strict, false);
  assert.equal(recipe.config.actions['system.site'].simpleConfigUpdate['page.front'], '/observatory');
});

test('results-site and publish print help and refuse unknown options', () => {
  for (const cmd of ['results-site', 'publish']) {
    const help = spawnSync(process.execPath, [CLI, cmd, '--help'], { encoding: 'utf8' });
    assert.equal(help.status, 0);
    assert.match(help.stdout, new RegExp(`Usage: node scripts/drupal-test.mjs ${cmd}`));
    const bad = spawnSync(process.execPath, [CLI, cmd, '--bogus'], { encoding: 'utf8' });
    assert.equal(bad.status, 2, bad.stderr);
  }
});
