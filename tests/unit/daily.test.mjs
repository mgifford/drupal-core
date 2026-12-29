/**
 * Unit tests for scripts/lib/daily.mjs. The run, prune and docker are
 * fakes; schedule files go to a temporary folder.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT } from '../../scripts/lib/exit-codes.mjs';
import { SourceError } from '../../scripts/lib/sources.mjs';
import { cronLine, launchAgentPlist, parseTime, runDaily, schedulePath, writeSchedule } from '../../scripts/lib/daily.mjs';

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'drupal-test.mjs');
const dockerUp = () => ({ code: 0, stdout: '29.1.0\n', stderr: '', error: null });
const dockerDown = () => ({ code: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?\n', error: null });
const opts = { root: '/r', config: {}, sourceId: 'drupal-core', keep: 7 };
const noReport = () => ({ dir: 'workspaces/report/drupal-core', index: 'workspaces/report/drupal-core/index.html', runs: 0 });

test('daily runs the full run, then prune --yes with the keep count', async () => {
  const seen = [];
  const result = await runDaily(opts, {
    capture: dockerUp,
    run: async (o) => { seen.push(['run', o]); return { exit_code: EXIT.OK }; },
    prune: (o) => { seen.push(['prune', o]); return { exit_code: EXIT.OK }; },
    report: (root, sourceId) => { seen.push(['report', root, sourceId]); return noReport(); },
  });
  assert.equal(result.exit_code, EXIT.OK);
  assert.equal(seen[0][0], 'run');
  assert.equal(seen[0][1].crawl, true);
  assert.equal(seen[0][1].lighthouse, true);
  assert.equal(seen[0][1].ref, null, 'the branch tip');
  assert.deepEqual([seen[1][0], seen[1][1].yes, seen[1][1].keep], ['prune', true, 7]);
  assert.deepEqual(seen[2], ['report', '/r', 'drupal-core'], 'the report comes last, after prune');
  assert.equal(result.report.runs, 0);
});

test('a report that cannot be written is shown and never changes the exit code', async () => {
  for (const runCode of [EXIT.OK, EXIT.TEST_FAILURE]) {
    const result = await runDaily(opts, {
      capture: dockerUp,
      run: async () => ({ exit_code: runCode }),
      prune: () => ({ exit_code: EXIT.OK }),
      report: () => { throw new Error('EACCES: permission denied'); },
    });
    assert.equal(result.exit_code, runCode);
    assert.equal(result.report, null);
    assert.match(result.report_error.message, /EACCES/);
  }
  const fsError = await runDaily(opts, { capture: dockerUp, run: async () => ({ exit_code: EXIT.OK }), prune: () => ({ exit_code: EXIT.OK }), report: () => { throw Object.assign(new Error('EACCES'), { code: 'EACCES' }); } });
  assert.equal(fsError.report_error.stack, null, 'a file system error needs no stack');
  const bug = await runDaily(opts, { capture: dockerUp, run: async () => ({ exit_code: EXIT.OK }), prune: () => ({ exit_code: EXIT.OK }), report: () => { throw new TypeError('x is not a function'); } });
  assert.equal(bug.exit_code, EXIT.OK);
  assert.match(bug.report_error.stack, /TypeError: x is not a function\n\s+at /, 'a bug keeps its stack');
  let reported = false;
  await runDaily(opts, { capture: dockerDown, report: () => { reported = true; } });
  assert.equal(reported, false, 'no run, no report');
});

test('without Docker there is no run and no prune, and the exit code is infrastructure', async () => {
  let called = false;
  const result = await runDaily(opts, { capture: dockerDown, run: async () => { called = true; }, prune: () => { called = true; } });
  assert.equal(called, false);
  assert.equal(result.exit_code, EXIT.INFRASTRUCTURE);
  assert.equal(result.docker.ok, false);
  assert.match(result.docker.detail, /Is the docker daemon running/);
  const missing = await runDaily(opts, { capture: () => ({ code: null, stdout: '', stderr: '', error: Object.assign(new Error('ENOENT'), { code: 'ENOENT' }) }) });
  assert.equal(missing.exit_code, EXIT.DEPENDENCY);
});

test("the run's exit code wins; a prune failure counts only after a passing run", async () => {
  const failingRun = async () => ({ exit_code: EXIT.TEST_FAILURE });
  const failingPrune = () => ({ exit_code: EXIT.INFRASTRUCTURE });
  assert.equal((await runDaily(opts, { capture: dockerUp, run: failingRun, prune: failingPrune, report: noReport })).exit_code, EXIT.TEST_FAILURE);
  assert.equal((await runDaily(opts, { capture: dockerUp, run: async () => ({ exit_code: EXIT.OK }), prune: failingPrune, report: noReport })).exit_code, EXIT.INFRASTRUCTURE);
  const busy = await runDaily(opts, {
    capture: dockerUp,
    run: async () => ({ exit_code: EXIT.OK }),
    prune: () => { throw new SourceError('another run is in progress', EXIT.INFRASTRUCTURE); },
    report: noReport,
  });
  assert.equal(busy.exit_code, EXIT.INFRASTRUCTURE);
  assert.match(busy.prune_error.message, /another run is in progress/);
  await assert.rejects(runDaily(opts, { capture: dockerUp, run: async () => ({ exit_code: EXIT.OK }), prune: () => { throw new TypeError('bug'); }, report: noReport }), TypeError, 'a programming error is not hidden');
});

test('parseTime accepts a 24-hour HH:MM and nothing else', () => {
  assert.deepEqual(parseTime('06:00'), { hour: 6, minute: 0 });
  assert.deepEqual(parseTime('6:05'), { hour: 6, minute: 5 });
  assert.deepEqual(parseTime('23:59'), { hour: 23, minute: 59 });
  for (const bad of ['24:00', '06:60', '6', '06:00pm', '', undefined, '06:00; rm -rf /']) {
    assert.throws(() => parseTime(bad), (e) => e.code === EXIT.CONFIG, String(bad));
  }
});

test('schedulePath puts the found tools first, once each, then the system folders', () => {
  assert.equal(
    schedulePath({ node: '/n/bin/node', ddev: '/opt/homebrew/bin/ddev', docker: '/usr/local/bin/docker', git: '/opt/homebrew/bin/git' }),
    '/n/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
  );
  assert.equal(schedulePath({ node: '/usr/bin/node', ddev: null }), '/usr/bin:/bin:/usr/sbin:/sbin');
});

test('the launchd agent escapes its values and, on macOS, passes plutil -lint', (t) => {
  const plist = launchAgentPlist({ root: '/Users/a & b/<repo>', nodePath: '/n/node', envPath: '/n:/usr/bin', hour: 6, minute: 0, sourceId: 'other' });
  assert.match(plist, /<string>\/Users\/a &amp; b\/&lt;repo&gt;<\/string>/);
  assert.ok(!plist.includes('a & b'), 'no raw ampersand');
  assert.match(plist, /<key>Hour<\/key>\s*<integer>6<\/integer>/);
  assert.match(plist, /<string>daily<\/string>\s*<string>other<\/string>/);
  assert.match(plist, /<key>RunAtLoad<\/key>\s*<false\/>/);
  if (process.platform !== 'darwin') {
    t.skip('plutil is macOS only');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'a.plist'), plist);
  const lint = spawnSync('plutil', ['-lint', path.join(dir, 'a.plist')], { encoding: 'utf8' });
  assert.equal(lint.status, 0, lint.stdout + lint.stderr);
});

test('the cron line quotes paths for the shell', () => {
  const line = cronLine({ root: "/Users/o'brien/repo", nodePath: '/n/node', envPath: '/n:/usr/bin', hour: 6, minute: 30 });
  assert.ok(line.startsWith('30 6 * * * '));
  assert.match(line, /cd '\/Users\/o'\\''brien\/repo' && PATH='\/n:\/usr\/bin' '\/n\/node' scripts\/drupal-test\.mjs daily >> '\/Users\/o'\\''brien\/repo\/workspaces\/logs\/daily\.log' 2>&1$/);
  const check = spawnSync('sh', ['-n', '-c', line.replace(/^(\S+\s+){5}/, '')]);
  assert.equal(check.status, 0, 'the command part parses');
});

test('writeSchedule writes only under workspaces/ and returns the install, check and remove commands', (t) => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'daily-root-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const s = writeSchedule({ root, nodePath: '/n/node', found: { node: '/n/node', ddev: '/opt/homebrew/bin/ddev', docker: null, git: '/usr/bin/git' }, at: '06:00', uid: 501 });
  assert.equal(s.at, '06:00');
  assert.deepEqual(s.missing, ['docker']);
  assert.ok(fs.existsSync(path.join(root, 'workspaces', 'schedule', 'local.drupal-main-observatory.daily.plist')));
  assert.ok(fs.statSync(path.join(root, 'workspaces', 'logs')).isDirectory(), 'launchd needs the log folder to exist');
  assert.deepEqual(fs.readdirSync(root), ['workspaces']);
  assert.match(s.install[1], /^launchctl bootstrap gui\/501 ~\/Library\/LaunchAgents\/local\.drupal-main-observatory\.daily\.plist$/);
  assert.match(s.remove[0], /^launchctl bootout gui\/501\/local\.drupal-main-observatory\.daily$/);
});

test('CLI: daily and schedule have help, and reject bad options without running', () => {
  for (const command of ['daily', 'schedule']) {
    const help = spawnSync(process.execPath, [CLI, command, '--help'], { encoding: 'utf8' });
    assert.equal(help.status, EXIT.OK);
    assert.match(help.stdout, new RegExp(`Usage: node scripts/drupal-test.mjs ${command}`));
  }
  assert.equal(spawnSync(process.execPath, [CLI, 'daily', '--keep', '0'], { encoding: 'utf8' }).status, EXIT.CONFIG);
  assert.equal(spawnSync(process.execPath, [CLI, 'daily', '--nope'], { encoding: 'utf8' }).status, EXIT.CONFIG);
  assert.equal(spawnSync(process.execPath, [CLI, 'schedule', '--at', '7pm'], { encoding: 'utf8' }).status, EXIT.CONFIG);
});

test('the cron line escapes % and quotes the source', () => {
  const line = cronLine({ root: '/Users/a/100%repo', nodePath: '/n/node', envPath: '/n:/usr/bin', hour: 6, minute: 0, sourceId: 'other' });
  assert.match(line, /cd '\/Users\/a\/100\\%repo'/);
  assert.ok(!/[^\\]%/.test(line), 'every % is escaped');
  assert.match(line, /daily 'other' >>/);
});
