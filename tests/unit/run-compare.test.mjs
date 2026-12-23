// Tests scripts/lib/run-compare.mjs: which run is compared with, and what
// the comparison and the daily summary report.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  METRIC_NOISE, compareRecords, formatDailySummary, metricChanges, previousComparable, testOutcomes,
} from '../../scripts/lib/run-compare.mjs';

const run = (id, { smoke = 'PASS', options = { crawl: true, lighthouse: true }, source = 'drupal-core' } = {}) => ({
  run_id: id, started_at: `2026-12-2${id.slice(-1)}T06:00:00.000Z`, source: { id: source, commit: `${id}-sha` }, options, suites: { smoke: { status: smoke } },
});

test('previousComparable picks the latest earlier run of the same source with the same options', () => {
  const current = run('run-5');
  const records = [
    run('run-1'),
    run('run-2', { options: { crawl: false, lighthouse: false } }),
    run('run-3', { smoke: 'NOT_RUN' }),
    run('run-4', { source: 'other' }),
    run('run-6'),
    current,
  ];
  assert.equal(previousComparable(records, current).run_id, 'run-1');
  assert.equal(previousComparable([current], current), null);
  // Started in the same second: the one that is not this run, whatever the ids.
  const twin = { ...run('run-5'), run_id: 'run-5-zzz' };
  assert.equal(previousComparable([twin, current], { ...current, run_id: 'run-5-aaa' }).run_id, 'run-5-zzz');
  // Records from before the options field count as runs without flags.
  const old = { ...run('run-0'), options: undefined };
  assert.equal(previousComparable([old], run('run-9', { options: { crawl: false, lighthouse: false } })).run_id, 'run-0');
});

test('testOutcomes reads each test\'s outcome by its suite titles; a skipped spec is not passed', () => {
  const report = { suites: [{ title: 'smoke.spec.ts', specs: [{ title: 'login', ok: true, tests: [{ status: 'expected' }] }], suites: [
    { title: 'content', specs: [
      { title: 'create page', ok: false, tests: [{ status: 'unexpected' }] },
      { title: 'delete page', ok: true, tests: [{ status: 'skipped' }] },
    ] },
  ] }] };
  assert.deepEqual([...testOutcomes(report)], [
    ['smoke.spec.ts > login', 'passed'],
    ['smoke.spec.ts > content > create page', 'failed'],
    ['smoke.spec.ts > content > delete page', 'skipped'],
  ]);
  assert.equal(testOutcomes(null).size, 0);
});

const m = (name, value, unit, page, kind = 'browser-timing') => ({ name, value, unit, kind, parameters: { page_path: page } });

test('metricChanges reports only changes beyond both the relative threshold and the unit floor', () => {
  const before = { measurements: [
    m('lcp', 1000, 'ms', '/a'), m('lcp', 100, 'ms', '/b'), m('cls', 0.01, 'unitless', '/a'),
    m('bytes', 100000, 'bytes', '/a', 'resource-proxy'), m('co2', 1, 'g', '/a', 'emissions-modelled'),
    m('tbt', 10, 'ms', '/a'), m('tbt', 30, 'ms', '/a'),
  ] };
  const now = { measurements: [
    m('lcp', 1300, 'ms', '/a'), // +30% and +300 ms: changed
    m('lcp', 140, 'ms', '/b'), // +40% but only +40 ms: under the floor
    m('cls', 0.05, 'unitless', '/a'), // +400% and +0.04: changed
    m('bytes', 110000, 'bytes', '/a', 'resource-proxy'), // +10%: noise
    m('co2', 5, 'g', '/a', 'emissions-modelled'), // modelled: not compared
    m('tbt', 100, 'ms', '/a'), // median 20 -> 100 ms: changed
  ] };
  const changes = metricChanges(before, now);
  assert.deepEqual(changes.map((c) => [c.name, c.page, c.change]), [['cls', '/a', 400], ['tbt', '/a', 400], ['lcp', '/a', 30]]);
  assert.equal(METRIC_NOISE.relative, 0.2);
});

/** A minimal evidence manifest for compareRuns. */
function manifest(runId, findings, { axe = '4.14.1', measurements = [] } = {}) {
  return {
    run: { run_id: runId, mode: 'evidence', synthetic: false },
    target: { source: { commit: `${runId}-sha` }, install_profile: 'standard', recipes: ['observatory_smoke'] },
    instrumentation: { server_tracing: false },
    environment: { browser: { name: 'chromium', version: '1' }, viewport: null, color_scheme: 'light', reduced_motion: null },
    tools: [{ name: 'axe-core', version: axe }],
    scenarios: [{ scenario_id: 'crawl-a', attempts: [{ status: 'PASS' }] }, { scenario_id: 'crawl-b', attempts: [{ status: 'PASS' }] }],
    findings: findings.map(([id, rule, scenario, result = 'violation']) => ({
      finding_id: id, rule_id: rule, scenario_id: scenario, impact: 'serious', result, fingerprint: { occurrence: `${rule}@${scenario}`, pattern: rule },
    })),
    measurements,
  };
}

function records(t, { axeNow = '4.14.1' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run-compare-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), JSON.stringify(data));
    return file;
  };
  const report = (failed) => ({ suites: [{ title: 'smoke', specs: ['login', 'create page'].map((title) => ({ title, ok: !failed.includes(title) })) }] });
  const log = (entries) => ({ available: true, errors: entries.filter((e) => e.severity === 'error').length, warnings: entries.filter((e) => e.severity === 'warning').length, entries });
  const previous = {
    run_id: 'run-1', source: { id: 'drupal-core', commit: 'aaaaaaaaaaaa1111' }, installation: { reused: true },
    suites: {
      smoke: { status: 'FAIL', results: write('r1/playwright-results.json', report(['login'])) },
      evidence: { status: 'PASS', manifest: write('r1/evidence.json', manifest('e1', [])), lighthouse: { status: 'PASS' } },
      crawl: { status: 'PASS', manifest: write('r1/crawl.json', manifest('c1', [['f1', 'heading-order', 'crawl-a'], ['f2', 'label', 'crawl-b']], { measurements: [m('lighthouse.lcp', 1000, 'ms', '/a')] })) },
    },
    site_log: log([{ severity: 'warning', type: 'page not found', message: '/node/4', count: 1 }]),
  };
  const current = {
    run_id: 'run-2', status: 'PASS', started_at: '2026-12-23T06:00:00Z', completed_at: '2026-12-23T06:02:10Z', record: 'workspaces/runs/drupal-core/run-2/run.json',
    source: { id: 'drupal-core', requested_ref: 'main', commit: 'bbbbbbbbbbbb2222' }, installation: { reused: true },
    stages: [{ name: 'site-log', status: 'ok' }],
    suites: {
      smoke: { status: 'PASS', counts: { passed: 1, failed: 1, skipped: 0 }, results: write('r2/playwright-results.json', report(['create page'])) },
      evidence: { status: 'PASS', manifest: write('r2/evidence.json', manifest('e2', [])), lighthouse: { status: 'PASS' } },
      crawl: { status: 'FAIL', totals: { scanned: 24, planned: 24, violations: 2, new: 1 }, manifest: write('r2/crawl.json', manifest('c2', [['f3', 'heading-order', 'crawl-a'], ['f4', 'color-contrast', 'crawl-a']], { axe: axeNow, measurements: [m('lighthouse.lcp', 1600, 'ms', '/a')] })) },
    },
    site_log: log([
      { severity: 'warning', type: 'page not found', message: '/node/5', count: 1 },
      { severity: 'error', type: 'php', message: 'TypeError in example()', count: 2 },
    ]),
    updates: { since: 'aaaaaaaaaaaa1111', commit_count: 2, commits: [{ commit: 'c'.repeat(40), subject: 'Fix a thing' }, { commit: 'd'.repeat(40), subject: 'Fix another' }] },
  };
  return { root, previous, current };
}

test('compareRecords reports status changes, test failures, findings, metrics and new log messages', (t) => {
  const { root, previous, current } = records(t);
  const c = compareRecords(previous, current, root);
  assert.equal(c.previous_run_id, 'run-1');
  assert.deepEqual(c.suites, [{ name: 'smoke', before: 'FAIL', now: 'PASS' }, { name: 'crawl', before: 'PASS', now: 'FAIL' }]);
  assert.deepEqual(c.smoke, { new_failures: ['smoke > create page'], fixed: ['smoke > login'] });
  assert.equal(c.findings.crawl.counts.new, 1);
  assert.equal(c.findings.crawl.counts.resolved, 1);
  assert.equal(c.findings.crawl.counts.recurring, 1);
  assert.deepEqual(c.findings.crawl.new, [{ rule_id: 'color-contrast', scenario_id: 'crawl-a', result: 'violation', count: 1 }]);
  assert.deepEqual(c.metrics.map((x) => [x.suite, x.name, x.change]), [['crawl', 'lighthouse.lcp', 60]]);
  // /node/4 and /node/5 are the same message; the PHP error is new.
  assert.deepEqual(c.log.new_messages.map((e) => e.type), ['php']);
  assert.deepEqual(c.log.errors, { before: 0, now: 1 });
  assert.deepEqual(c.notes, []);

  const summary = formatDailySummary({ ...current, comparison: c });
  for (const line of [
    '# Observatory run run-2: PASS',
    'Installation reused. Compared with run-1 at `aaaaaaaaaaaa`.',
    'Upstream: 2 commits since `aaaaaaaaaaaa`.',
    '- Axe crawl: FAIL, 24 of 24 pages, 2 violations, 1 not in the baseline',
    '- Drupal log: 1 error, 1 warning',
    '- crawl: PASS -> FAIL',
    '- New test failure: smoke > create page',
    '- Passing again: smoke > login',
    '- crawl findings: 1 new, 1 resolved',
    '  - violation color-contrast on crawl-a',
    '- lighthouse.lcp on /a: 1000 ms -> 1600 ms (+60%)',
    '- Drupal log errors: 0 -> 1',
    '- New log message: error php: TypeError in example() (x2)',
    '- `cccccccccccc` Fix a thing',
  ]) {
    assert.ok(summary.includes(line), `missing: ${line}\n${summary}`);
  }
  assert.ok(!/[\u2013\u2014]/.test(summary), 'no en or em dashes');
});

test('runs that are not comparable list findings as such and compare no metrics', (t) => {
  const { root, previous, current } = records(t, { axeNow: '4.15.0' });
  const c = compareRecords(previous, current, root);
  assert.equal(c.findings.crawl.comparable, false);
  assert.equal(c.findings.crawl.counts['not-comparable'], 3);
  assert.deepEqual(c.metrics, []);
  assert.match(c.notes.join(' '), /crawl: not comparable \(tools\.axe-core 4\.14\.1 -> 4\.15\.0\)/);
});

test('missing files become notes, and a run with no changes says so', (t) => {
  const { root, previous, current } = records(t);
  fs.rmSync(path.join(root, previous.suites.crawl.manifest));
  delete previous.suites.smoke.results;
  delete previous.site_log;
  const same = { ...current, suites: { ...current.suites, smoke: { ...current.suites.smoke, status: 'FAIL' }, crawl: { ...current.suites.crawl, status: 'PASS' } } };
  const c = compareRecords(previous, same, root);
  assert.equal(c.smoke, null);
  assert.equal(c.log, null);
  assert.equal(c.findings.crawl, undefined);
  assert.equal(c.notes.length, 3, c.notes.join('\n'));
  const summary = formatDailySummary({ ...same, comparison: c, updates: null });
  // Parts were not compared, so the summary does not claim there were no changes.
  assert.match(summary, /- No changes found in what could be compared; the notes below say what could not be\./);
  assert.doesNotMatch(summary, /No changes beyond the noise threshold/);
  assert.match(summary, /- Note: The crawl manifest of the previous run is missing/);
  assert.match(formatDailySummary({ ...same, comparison: null }), /No earlier run with the same options to compare with\./);
});

test('findings of one rule on one page are listed once, with a count, violations first', (t) => {
  const { root, previous, current } = records(t);
  const file = path.join(root, current.suites.crawl.manifest);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [i, el] of ['a', 'b', 'c'].entries()) {
    data.findings.push({ finding_id: `n${i}`, rule_id: 'color-contrast', scenario_id: 'crawl-b', impact: 'serious', result: 'needs-review', fingerprint: { occurrence: `cc-${el}`, pattern: 'cc' } });
  }
  fs.writeFileSync(file, JSON.stringify(data));
  const c = compareRecords(previous, current, root);
  assert.deepEqual(c.findings.crawl.new.map((f) => [f.result, f.rule_id, f.scenario_id, f.count]), [
    ['violation', 'color-contrast', 'crawl-a', 1],
    ['needs-review', 'color-contrast', 'crawl-b', 3],
  ]);
  assert.match(formatDailySummary({ ...current, comparison: c }), /  - needs-review color-contrast on crawl-b \(x3\)/);
});

test('metric changes between a new and a reused installation carry a note', (t) => {
  const { root, previous, current } = records(t);
  const c = compareRecords({ ...previous, installation: { reused: false } }, current, root);
  assert.deepEqual(c.installations, { before: 'created', now: 'reused' });
  assert.match(c.notes.join(' '), /installation was created and this run's reused; a new site starts with empty caches/);
});

test('a test that failed and is now skipped or gone is not passing again', (t) => {
  const { root, previous, current } = records(t);
  const write = (file, data) => fs.writeFileSync(path.join(root, file), JSON.stringify(data));
  write(previous.suites.smoke.results, { suites: [{ title: 'smoke', specs: [
    { title: 'login', ok: false, tests: [{ status: 'unexpected' }] },
    { title: 'create page', ok: false, tests: [{ status: 'unexpected' }] },
    { title: 'edit page', ok: false, tests: [{ status: 'unexpected' }] },
  ] }] });
  write(current.suites.smoke.results, { suites: [{ title: 'smoke', specs: [
    { title: 'login', ok: true, tests: [{ status: 'expected' }] },
    { title: 'create page', ok: true, tests: [{ status: 'skipped' }] },
  ] }] });
  assert.deepEqual(compareRecords(previous, current, root).smoke, { new_failures: [], fixed: ['smoke > login'] });
  // A run whose global setup failed has no tests at all: nothing is fixed.
  write(current.suites.smoke.results, { suites: [], errors: [{ message: 'global setup failed' }] });
  assert.deepEqual(compareRecords(previous, current, root).smoke, { new_failures: [], fixed: [] });
});

test('a zero baseline counts as a change without a percentage', () => {
  const changes = metricChanges({ measurements: [m('tbt', 0, 'ms', '/a')] }, { measurements: [m('tbt', 120, 'ms', '/a'), m('tbt2', 0, 'ms', '/a')] });
  assert.deepEqual(changes.map((c) => [c.name, c.change]), [['tbt', null]]);
});

test('run.json keeps every metric change; the summary lists 20 and says how many more', (t) => {
  const { root, previous, current } = records(t);
  const many = (value) => Array.from({ length: 25 }, (_, i) => m(`metric-${i}`, value + i, 'ms', '/a'));
  for (const [r, value] of [[previous, 1000], [current, 2000]]) {
    const file = path.join(root, r.suites.evidence.manifest);
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), measurements: many(value) }));
  }
  const c = compareRecords(previous, current, root);
  assert.equal(c.metrics.filter((x) => x.suite === 'evidence').length, 25);
  const summary = formatDailySummary({ ...current, comparison: c });
  assert.equal((summary.match(/^- metric-\d+ on \/a:/gm) ?? []).length, 20);
  assert.match(summary, /- and 6 more metric changes in run\.json/);
});

test('the summary of a run that failed early has no suites and one line per failed stage', () => {
  const record = {
    run_id: 'run-x', status: 'INFRASTRUCTURE_ERROR', started_at: '2026-12-23T06:00:00Z', record: 'workspaces/runs/drupal-core/run-x/run.json',
    source: { id: 'drupal-core', requested_ref: 'main', commit: null },
    stages: [{ name: 'ddev-start', status: 'INFRASTRUCTURE_ERROR', detail: 'ddev start failed:\n  Docker is not running\n' }],
    comparison: null,
  };
  const summary = formatDailySummary(record);
  assert.match(summary, /^# Observatory run run-x: INFRASTRUCTURE_ERROR$/m);
  assert.match(summary, /^- Smoke: not run$/m);
  assert.match(summary, /^- Stage ddev-start: INFRASTRUCTURE_ERROR: ddev start failed: Docker is not running$/m);
});

test('every new log message is kept in run.json; the summary lists 10 and says how many more', (t) => {
  const { root, previous, current } = records(t);
  const entries = Array.from({ length: 12 }, (_, i) => ({ severity: 'error', type: `type-${String.fromCharCode(97 + i)}`, message: 'boom', count: 1 }));
  const c = compareRecords(previous, { ...current, site_log: { ...current.site_log, entries } }, root);
  assert.equal(c.log.new_messages.length, 12);
  const summary = formatDailySummary({ ...current, comparison: c });
  assert.equal((summary.match(/^- New log message:/gm) ?? []).length, 10);
  assert.match(summary, /- and 2 more new log messages in run\.json/);
});
