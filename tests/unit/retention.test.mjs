/**
 * Unit tests for scripts/lib/retention.mjs. A fake command runner stands in
 * for git, ddev and docker, so nothing outside a temporary folder is touched.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EXIT } from '../../scripts/lib/exit-codes.mjs';
import { findInstallations, formatPrune, planPrune, pruneInstallations } from '../../scripts/lib/retention.mjs';

const SOURCE = 'drupal-core';
const sha = (n) => n.toString(16).padStart(2, '0').repeat(20);
const project = (commit) => `obs-${SOURCE}-${commit.slice(0, 12)}`;

/** A root with installations of the given commits; `used` maps commit to a run start time. */
function fixture(t, commits, { used = {}, bad = {} } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'retention-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const base = path.join(root, 'workspaces', 'installations', SOURCE);
  const store = path.join(root, 'workspaces', 'sources', SOURCE);
  fs.mkdirSync(store, { recursive: true });
  for (const commit of commits) {
    fs.mkdirSync(path.join(base, commit, '.ddev'), { recursive: true });
    fs.writeFileSync(path.join(base, commit, '.ddev', 'config.yaml'), `name: ${bad[commit] === 'config' ? 'drupal-core' : project(commit)}\n`);
    if (used[commit]) {
      const runDir = path.join(root, 'workspaces', 'runs', SOURCE, `run-${used[commit].replace(/[-:]/g, '').slice(0, 15)}Z-${commit.slice(0, 8)}`);
      fs.mkdirSync(runDir, { recursive: true });
      fs.writeFileSync(path.join(runDir, 'run.json'), JSON.stringify({ started_at: used[commit], installation: { path: path.join('workspaces', 'installations', SOURCE, commit) } }));
    }
  }
  return { root, base, store, config: { sources: { [SOURCE]: { type: 'git', directory: `workspaces/sources/${SOURCE}` } } } };
}

/** A fake git/ddev/docker. Records every call; `fail` makes a matching call fail. */
function fakeCommands({ base, projects = [], volumes = [], images = [], notWorktree = [], foreign = [], fail = null, missing = null, listOutput = null }) {
  const calls = [];
  const capture = (command, args) => {
    const line = [command, ...args].join(' ');
    calls.push(line);
    if (missing === command) {
      return { code: null, stdout: '', stderr: '', error: Object.assign(new Error(`spawn ${command} ENOENT`), { code: 'ENOENT' }) };
    }
    if (fail && line.startsWith(fail)) {
      return { code: 1, stdout: '', stderr: `simulated failure of ${fail}`, error: null };
    }
    if (command === 'git' && args[2] === 'rev-parse') {
      const dir = args[1];
      const commit = path.basename(dir);
      const store = path.join(path.dirname(path.dirname(base)), 'sources', SOURCE);
      return notWorktree.includes(commit)
        ? { code: 0, stdout: `${sha(0xee)}\n${path.dirname(base)}\n${store}\n`, stderr: '', error: null }
        : { code: 0, stdout: `${commit}\n${dir}\n${foreign.includes(commit) ? '/some/other/clone/.git' : store}\n`, stderr: '', error: null };
    }
    if (command === 'ddev' && args[0] === 'list') {
      return { code: 0, stdout: listOutput ?? JSON.stringify({ raw: projects }), stderr: '', error: null };
    }
    if (command === 'docker' && args[0] === 'volume' && args[1] === 'ls') {
      return { code: 0, stdout: volumes.join('\n') + '\n', stderr: '', error: null };
    }
    if (command === 'docker' && args[0] === 'images') {
      return { code: 0, stdout: images.join('\n') + '\n', stderr: '', error: null };
    }
    return { code: 0, stdout: '', stderr: '', error: null };
  };
  return { capture, calls };
}

/** Commands that change something. */
const CHANGES = /^ddev delete|^docker (volume rm|rmi)|worktree remove/;
const registered = (base, commit) => ({ name: project(commit), approot: path.join(base, commit), status: 'stopped' });

test('findInstallations trusts only worktrees at their commit with the matching DDEV project', (t) => {
  const good = sha(1);
  const wrongConfig = sha(2);
  const notTree = sha(3);
  const foreignTree = sha(4);
  const { root, base, store } = fixture(t, [good, wrongConfig, notTree, foreignTree], { used: { [good]: '2026-12-20T06:00:00.000Z' }, bad: { [wrongConfig]: 'config' } });
  // A link to a valid-looking installation elsewhere, and a broken link.
  const outside = fixture(t, [sha(5)]);
  fs.symlinkSync(path.join(outside.base, sha(5)), path.join(base, sha(5)));
  fs.symlinkSync(path.join(root, 'nowhere'), path.join(base, sha(6)));
  fs.mkdirSync(path.join(base, 'scratch'));
  fs.writeFileSync(path.join(base, '.DS_Store'), '');
  const { capture } = fakeCommands({ base, notWorktree: [notTree], foreign: [foreignTree] });
  const found = findInstallations(root, SOURCE, { store, capture });
  const by = Object.fromEntries(found.map((i) => [i.commit, i]));
  assert.equal(found.length, 7, 'dotfiles are ignored');
  assert.equal(by[sha(5)].eligible, false);
  assert.match(by[sha(5)].reason, /symbolic link/);
  assert.match(by[sha(6)].reason, /symbolic link/, 'a broken link does not abort the listing');
  assert.equal(by[foreignTree].eligible, false);
  assert.match(by[foreignTree].reason, /not of the source store/);
  assert.equal(by[good].eligible, true);
  assert.equal(by[good].project, project(good));
  assert.equal(by[good].last_used, '2026-12-20T06:00:00.000Z');
  assert.equal(by[wrongConfig].eligible, false);
  assert.match(by[wrongConfig].reason, /does not name the project/);
  assert.equal(by[notTree].eligible, false);
  assert.match(by[notTree].reason, /not a Git worktree/);
  assert.equal(by.scratch.eligible, false);
  assert.match(by.scratch.reason, /not named after a commit/);
});

test('planPrune keeps the most recently used and lists obs- projects that are not installations here', (t) => {
  const commits = [1, 2, 3, 4].map(sha);
  const used = { [commits[0]]: '2026-12-01T06:00:00Z', [commits[1]]: '2026-12-04T06:00:00Z', [commits[2]]: '2026-12-02T06:00:00Z', [commits[3]]: '2026-12-03T06:00:00Z' };
  const { root, base, store } = fixture(t, commits, { used });
  const { capture } = fakeCommands({ base });
  const elsewhere = { name: 'obs-drupal-core-1dec2b8cc196', approot: '/elsewhere/worktree/install', status: 'stopped' };
  const plan = planPrune({
    root,
    sourceId: SOURCE,
    installations: findInstallations(root, SOURCE, { store, capture }),
    projects: [registered(base, commits[0]), elsewhere, { name: 'drupal-core', approot: root }, { name: 'obs-other-aaaaaaaaaaaa', approot: '/x' }],
    keep: 2,
  });
  assert.deepEqual(plan.keep.map((i) => i.commit), [commits[1], commits[3]]);
  assert.deepEqual(plan.remove.map((i) => i.commit), [commits[2], commits[0]]);
  assert.deepEqual(plan.other_projects.map((p) => p.name), ['obs-drupal-core-1dec2b8cc196'], 'the root project and other sources are not listed');
});

test('prune without --yes changes nothing', (t) => {
  const commits = [1, 2, 3].map(sha);
  const { root, base, config } = fixture(t, commits, { used: { [commits[0]]: '2026-12-01T00:00:00Z', [commits[1]]: '2026-12-02T00:00:00Z', [commits[2]]: '2026-12-03T00:00:00Z' } });
  const { capture, calls } = fakeCommands({ base, projects: commits.map((c) => registered(base, c)) });
  const result = pruneInstallations({ root, config, sourceId: SOURCE, keep: 1 }, { capture });
  assert.equal(result.dry_run, true);
  assert.equal(result.exit_code, EXIT.OK);
  assert.equal(result.remove.length, 2);
  assert.deepEqual(result.removed, []);
  assert.equal(calls.filter((c) => CHANGES.test(c)).length, 0, calls.join('\n'));
  assert.match(formatPrune(result), /dry run: nothing removed; add --yes to remove/);
  assert.match(formatPrune(result), /Would remove \(2\):/);
  assert.equal(fs.existsSync(path.join(root, 'workspaces', 'state', 'run.lock')), false, 'the lock is released');
});

test('prune --yes removes the project by name, its leftover volumes and images, then the folder', (t) => {
  const keep = sha(1);
  const old = sha(2);
  const { root, base, config } = fixture(t, [keep, old], { used: { [keep]: '2026-12-02T00:00:00Z', [old]: '2026-12-01T00:00:00Z' } });
  const p = project(old);
  const { capture, calls } = fakeCommands({
    base,
    projects: [registered(base, keep), registered(base, old)],
    volumes: [`${p}-mariadb`, `${p}_project_mutagen`, `${project(keep)}-mariadb`, 'drupal-core-mariadb', `${p}-mariadb-extra`],
    images: [`ddev/ddev-webserver:v1.25.5-${p}-built`, `ddev/ddev-dbserver-mariadb-11.8:v1.25.5-${p}-built`, `ddev/ddev-webserver:v1.25.5-${project(keep)}-built`, 'ddev/ddev-webserver:v1.25.5-drupal-core-built'],
  });
  const result = pruneInstallations({ root, config, sourceId: SOURCE, keep: 1, yes: true }, { capture });
  assert.equal(result.exit_code, EXIT.OK);
  assert.deepEqual(result.removed.map((i) => i.commit), [old]);
  const changes = calls.filter((c) => CHANGES.test(c));
  assert.deepEqual(changes, [
    `ddev delete --omit-snapshot --yes ${p}`,
    `docker volume rm ${p}-mariadb`,
    `docker volume rm ${p}_project_mutagen`,
    `docker rmi ddev/ddev-webserver:v1.25.5-${p}-built`,
    `docker rmi ddev/ddev-dbserver-mariadb-11.8:v1.25.5-${p}-built`,
    `git --git-dir ${path.join(root, 'workspaces', 'sources', SOURCE)} worktree remove --force ${path.join(base, old)}`,
  ]);
  assert.ok(!calls.some((c) => c.includes(project(keep)) && /delete|rm/.test(c)), 'the kept installation is not touched');
  assert.ok(!calls.some((c) => / drupal-core(-mariadb)?$/.test(c) && /delete|rm/.test(c)), 'the root project is not touched');
  assert.match(formatPrune(result), new RegExp(`Removed ${old.slice(0, 12)}: ddev delete`));
});

test('a failed ddev delete stops that removal and leaves the folder; the exit code is infrastructure', (t) => {
  const keep = sha(1);
  const old = sha(2);
  const { root, base, config } = fixture(t, [keep, old], { used: { [keep]: '2026-12-02T00:00:00Z', [old]: '2026-12-01T00:00:00Z' } });
  const { capture, calls } = fakeCommands({ base, projects: [registered(base, keep), registered(base, old)], fail: 'ddev delete' });
  const result = pruneInstallations({ root, config, sourceId: SOURCE, keep: 1, yes: true }, { capture });
  assert.equal(result.exit_code, EXIT.INFRASTRUCTURE);
  assert.equal(result.failed.length, 1);
  assert.match(result.failed[0].error, /ddev delete obs-drupal-core-020202020202 failed: simulated failure/);
  assert.ok(!calls.some((c) => c.includes('worktree remove')), 'the folder stays while its database may remain');
  assert.match(formatPrune(result), /Not removed 020202020202/);
});

test('a project of that name registered somewhere else is not touched', (t) => {
  const keep = sha(1);
  const old = sha(2);
  const { root, base, config } = fixture(t, [keep, old], { used: { [keep]: '2026-12-02T00:00:00Z', [old]: '2026-12-01T00:00:00Z' } });
  const { capture, calls } = fakeCommands({ base, projects: [registered(base, keep), { name: project(old), approot: '/another/worktree/copy' }] });
  const result = pruneInstallations({ root, config, sourceId: SOURCE, keep: 1, yes: true }, { capture });
  assert.equal(result.exit_code, EXIT.INFRASTRUCTURE);
  assert.match(result.failed[0].error, /registered at \/another\/worktree\/copy, not here; not touched/);
  assert.ok(!calls.some((c) => CHANGES.test(c)));
});

test('prune refuses a keep below 1, and --yes does not start while a run holds the lock', (t) => {
  const { root, base, config } = fixture(t, [sha(1)]);
  const { capture } = fakeCommands({ base });
  assert.throws(() => pruneInstallations({ root, config, sourceId: SOURCE, keep: 0 }, { capture }), (e) => e.code === EXIT.CONFIG);
  fs.mkdirSync(path.join(root, 'workspaces', 'state'), { recursive: true });
  fs.writeFileSync(path.join(root, 'workspaces', 'state', 'run.lock'), JSON.stringify({ pid: process.pid, host: os.hostname(), run_id: 'run-busy', started_at: new Date().toISOString() }));
  assert.throws(() => pruneInstallations({ root, config, sourceId: SOURCE, yes: true }, { capture }), /another run is in progress \(run-busy/);
});

const stale = (root) => {
  fs.mkdirSync(path.join(root, 'workspaces', 'state'), { recursive: true });
  const file = path.join(root, 'workspaces', 'state', 'run.lock');
  fs.writeFileSync(file, JSON.stringify({ pid: 2 ** 22 + 12345, host: os.hostname(), run_id: 'run-gone', started_at: '2026-12-20T06:00:00Z' }));
  return file;
};

test('a dry run leaves a stale lock for the next run to report; --yes replaces it and says so', (t) => {
  const { root, base, config } = fixture(t, [sha(1)]);
  const lock = stale(root);
  const { capture } = fakeCommands({ base, projects: [registered(base, sha(1))] });
  pruneInstallations({ root, config, sourceId: SOURCE }, { capture });
  assert.ok(fs.existsSync(lock), 'the dry run took no lock');
  const result = pruneInstallations({ root, config, sourceId: SOURCE, yes: true }, { capture });
  assert.equal(result.replaced_lock.run_id, 'run-gone');
  assert.match(formatPrune(result), /Replaced the lock of an earlier run whose process is gone \(run-gone/);
  assert.equal(fs.existsSync(lock), false, 'released afterwards');
});

test('unreadable ddev list output removes nothing', (t) => {
  const { root, base, config } = fixture(t, [sha(1), sha(2)], { used: { [sha(1)]: '2026-12-02T00:00:00Z', [sha(2)]: '2026-12-01T00:00:00Z' } });
  for (const listOutput of ['{"level":"info"}', 'not json', '{"raw":{"name":"x"}}']) {
    const { capture, calls } = fakeCommands({ base, listOutput });
    assert.throws(() => pruneInstallations({ root, config, sourceId: SOURCE, keep: 1, yes: true }, { capture }), /unexpected output; nothing removed/);
    assert.ok(!calls.some((c) => CHANGES.test(c)), listOutput);
  }
  const { capture } = fakeCommands({ base, listOutput: '{"raw":null}' });
  assert.equal(pruneInstallations({ root, config, sourceId: SOURCE, keep: 1 }, { capture }).remove.length, 1, 'no projects at all is fine');
});

test('an unregistered installation skips ddev delete; later failures stop before or report the folder step', (t) => {
  const fx = fixture(t, [sha(1), sha(2)], { used: { [sha(1)]: '2026-12-02T00:00:00Z', [sha(2)]: '2026-12-01T00:00:00Z' } });
  const p = project(sha(2));
  const run = (opts) => {
    const cmds = fakeCommands({ base: fx.base, projects: [registered(fx.base, sha(1))], volumes: [`${p}-mariadb`], ...opts });
    return { result: pruneInstallations({ root: fx.root, config: fx.config, sourceId: SOURCE, keep: 1, yes: true }, { capture: cmds.capture }), calls: cmds.calls };
  };
  const ok = run({});
  assert.deepEqual(ok.result.removed.map((i) => i.commit), [sha(2)]);
  assert.ok(!ok.calls.some((c) => c.startsWith('ddev delete')));
  const volumeFails = run({ fail: 'docker volume rm' });
  assert.equal(volumeFails.result.exit_code, EXIT.INFRASTRUCTURE);
  assert.ok(!volumeFails.calls.some((c) => c.includes('worktree remove')), 'the folder stays while the volume does');
  const folderFails = run({ fail: 'git --git-dir' });
  assert.match(folderFails.result.failed[0].error, /removing the installation folder failed/);
  assert.deepEqual(folderFails.result.failed[0].done, [`docker volume rm ${p}-mariadb`]);
  const noDocker = run({ missing: 'docker' });
  assert.equal(noDocker.result.exit_code, EXIT.DEPENDENCY);
  assert.match(noDocker.result.failed[0].error, /command not found/);
});

test('a missing git is a dependency error, not a list of non-worktrees', (t) => {
  const { root, base, config } = fixture(t, [sha(1)]);
  const { capture } = fakeCommands({ base, missing: 'git' });
  assert.throws(() => pruneInstallations({ root, config, sourceId: SOURCE }, { capture }), (e) => e.code === EXIT.DEPENDENCY && /git: command not found/.test(e.message));
});
