/**
 * Unit tests for scripts/lib/results-model.mjs and results-report.mjs.
 * Run records and manifests are small fixtures in a temporary folder.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageName, pathFromTitle, runModel } from '../../scripts/lib/results-model.mjs';
import { esc, formatValue, writeReport } from '../../scripts/lib/results-report.mjs';

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'drupal-test.mjs');
const SECRET = 'form-SECRETTOKEN123';
const SELECTOR = '#edit-secret-selector';

function finding(scenario, url, rule, result, extra = {}) {
  return {
    finding_id: `fnd-${Math.random().toString(16).slice(2)}`, rule_id: rule, rule_url: `https://dequeuniversity.com/rules/axe/4.14/${rule}`,
    result, impact: 'serious', wcag_candidates: ['1.4.3'], scenario_id: scenario, url,
    target: [SELECTOR], html: `<input name="form_build_id" value="${SECRET}">`, message: `${rule} message`, ...extra,
  };
}

function fixture(t, { withManifests = true } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'results-root-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (rel, data) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof data === 'string' ? data : JSON.stringify(data));
  };
  const crawlManifest = 'tests/playwright/reports/evidence/run-c/manifest.json';
  const evidenceManifest = 'tests/playwright/reports/evidence/run-e/manifest.json';
  if (withManifests) {
    write(crawlManifest, {
      scenarios: [
        { scenario_id: 'crawl-installed-admin', title: 'axe crawl (installed): Admin dashboard (/admin)' },
        { scenario_id: 'crawl-installed-user-login', title: 'axe crawl (installed): User login (/user/login)' },
      ],
      findings: [
        finding('crawl-installed-admin', '/admin', 'color-contrast', 'needs-review'),
        finding('crawl-installed-admin', '/admin', 'color-contrast', 'needs-review'),
        finding('crawl-installed-admin', '/admin', 'heading-order', 'violation'),
      ],
      measurements: [
        { name: 'browser.request_count', value: 21, unit: 'count', scenario_id: 'crawl-installed-admin' },
        { name: 'browser.transfer_bytes', value: 204800, unit: 'bytes', scenario_id: 'crawl-installed-admin' },
        { name: 'browser.co2e_modelled', value: 0.0271, unit: 'g', scenario_id: 'crawl-installed-admin' },
      ],
    });
    write(evidenceManifest, {
      scenarios: [{ scenario_id: 'admin-content-overview', title: 'Content overview as an editor' }],
      findings: [],
      measurements: [
        { name: 'lighthouse.first_contentful_paint', value: 286.08, unit: 'ms', parameters: { page_id: 'user-login', page_path: '/user/login', preset: 'desktop', valid_runs: 3 } },
        { name: 'lighthouse.cumulative_layout_shift', value: 0, unit: 'unitless', parameters: { page_id: 'user-login', page_path: '/user/login', preset: 'desktop', valid_runs: 3 } },
        { name: 'browser.request_count', value: 84, unit: 'count', scenario_id: 'admin-content-overview' },
      ],
    });
  }
  const record = (id, started, extra = {}) => ({
    run_id: id, status: 'PASS', exit_code: 0, started_at: started, completed_at: started, duration_ms: 144092,
    record: `workspaces/runs/drupal-core/${id}/run.json`,
    source: { id: 'drupal-core', repository: 'https://git.drupalcode.org/project/drupal.git', requested_ref: 'main', commit: '1dcb7e44552c1ec7a357d9afdc393daec9a9e1e7' },
    installation: { reused: true, ddev_project: 'obs-drupal-core-1dcb7e44552c', php_version: '8.5.12', database: { type: 'mariadb', version: '11.8' }, install_profile: 'standard', test_account: 'observatory-test' },
    stages: [
      { name: 'pin', status: 'ok', duration_ms: 920, detail: 'reused' },
      { name: 'test-account', status: 'ok', duration_ms: 10, detail: 'observatory-test (uid 2), password rotated' },
    ],
    suites: {
      smoke: { status: 'PASS', counts: { passed: 5, failed: 0, skipped: 0, flaky: 0 } },
      evidence: { status: 'PASS', manifest: evidenceManifest, lighthouse: { status: 'PASS' } },
      crawl: {
        status: 'PASS', manifest: crawlManifest,
        totals: { planned: 2, scanned: 2, skipped: 0, violations: 1, new: 0, resolved: 0 },
        pages: [
          { path: '/admin', status: 'scanned', http_status: 200, violations: 1, new: 0, reason: null },
          { path: '/user/login', status: 'scanned', http_status: 200, violations: 0, new: 0, reason: null },
        ],
      },
    },
    updates: { since: '89cf8bbd1d00e55db29fafabc8295a350c8a38f6', commit_count: 1, commits: [{ commit: '1dcb7e44552c1ec7a357d9afdc393daec9a9e1e7', subject: 'fix: empty <th>' }], changed_areas: [] },
    site_log: { available: true, errors: 0, warnings: 1, counts: { warning: 1 }, entries: [
      { severity: 'warning', type: 'php', message: '<script>alert(1)</script>', count: 2, last: 1 },
      { severity: 'notice', type: 'user', message: 'Login link https://x.ddev.site/user/reset/2/1798147050/8cT_mJr1x8D8bBmcbzgr/login for observatory-test', count: 1, last: 1 },
    ] },
    comparison: {
      previous_run_id: 'run-20261223T000000Z-bbbbbbbb', previous_commit: 'x', suites: [{ name: 'smoke', before: 'PASS', now: 'FAIL' }], smoke: { new_failures: ['smoke > creates a Basic page'], fixed: [] },
      findings: { crawl: { comparable: true, new: [{ rule_id: 'heading-order', scenario_id: 'crawl-installed-admin', result: 'violation', count: 1 }], resolved: [] } },
      metrics: [{ suite: 'crawl', name: 'browser.request_count', page: 'crawl-installed-admin', unit: 'count', before: 27, now: 21, change: -22.2 }],
      log: { errors: { before: 0, now: 0 }, warnings: { before: 1, now: 1 }, new_messages: [{ severity: 'warning', type: 'php', message: 'Undefined index', count: 1 }] },
      notes: ['caches'],
    },
    notes: [],
    ...extra,
  });
  return { root, record };
}

test('pathFromTitle and pageName read the crawl scenario title', () => {
  assert.equal(pathFromTitle('axe crawl (installed): Admin dashboard (/admin)'), '/admin');
  assert.equal(pageName('axe crawl (installed): Admin dashboard (/admin)'), 'Admin dashboard');
  assert.equal(pathFromTitle('Content overview as an editor'), null);
});

test('the model groups findings by page, rule and result, without snippets or selectors', (t) => {
  const { root, record } = fixture(t);
  const m = runModel(record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z'), root);
  assert.equal(m.findings.length, 2);
  assert.deepEqual(m.findings.map((f) => [f.result, f.rule_id, f.elements, f.new_since_previous]), [
    ['violation', 'heading-order', 1, true],
    ['needs-review', 'color-contrast', 2, false],
  ]);
  const text = JSON.stringify(m);
  assert.ok(!text.includes(SECRET), 'no HTML snippet');
  assert.ok(!text.includes(SELECTOR), 'no selector');
  assert.ok(!text.includes('observatory-test'), 'no test account, not even in a stage detail or log message');
  assert.equal(m.stages[1].detail, '[test account] (uid 2), password rotated');
  assert.ok(!text.includes('8cT_mJr1x8D8bBmcbzgr'), 'no one-time login token');
  assert.match(m.log.entries[1].message, /\/user\/reset\/\[redacted\] for \[test account\]/);
});

test('findings are "not compared" when the comparison is missing or not comparable', (t) => {
  const { root, record } = fixture(t);
  const none = runModel(record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z', { comparison: null }), root);
  assert.deepEqual([...new Set(none.findings.map((f) => f.new_since_previous))], [null]);
  const r = record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z');
  r.comparison.findings.crawl = { comparable: false, differences: [{ field: 'tools.axe-core', baseline: '4.12.1', current: '4.14.1' }], new: [], resolved: [] };
  const m = runModel(r, root);
  assert.deepEqual([...new Set(m.findings.map((f) => f.new_since_previous))], [null]);
  assert.deepEqual(m.comparison.findings.crawl.differences, [{ field: 'tools.axe-core', previous: '4.12.1', current: '4.14.1' }]);
  const result = writeReport(root, 'drupal-core', { records: [r] });
  const html = fs.readFileSync(path.join(root, result.dir, 'runs', `${r.run_id}.html`), 'utf8');
  assert.match(html, /Not compared: the two runs differ in what was measured/);
  assert.match(html, /<code>tools\.axe-core<\/code> was &quot;4\.12\.1&quot;, now &quot;4\.14\.1&quot;/);
  assert.match(html, /<td>not compared<\/td>/);
  assert.match(html, /Evidence findings<\/h3>\n<p>Not compared\.<\/p>/, 'a suite without a comparison says so');
});

test('pages carry their measurements, and Lighthouse values are grouped by page', (t) => {
  const { root, record } = fixture(t);
  const m = runModel(record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z'), root);
  const admin = m.pages.find((p) => p.path === '/admin');
  assert.deepEqual([admin.name, admin.requests, admin.transfer_bytes, admin.co2e_grams, admin.needs_review_elements], ['Admin dashboard', 21, 204800, 0.0271, 2]);
  assert.equal(m.pages.find((p) => p.path === '/user/login').requests, null, 'no measurement, no number');
  assert.equal(m.lighthouse.length, 1);
  assert.deepEqual(m.lighthouse[0].metrics.first_contentful_paint, { value: 286.08, unit: 'ms' });
  assert.equal(m.source.commit_url, 'https://git.drupalcode.org/project/drupal/-/commit/1dcb7e44552c1ec7a357d9afdc393daec9a9e1e7');
});

test('without manifests the model keeps the record pages and says details are missing', (t) => {
  const { root, record } = fixture(t, { withManifests: false });
  const m = runModel(record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z'), root);
  assert.equal(m.pages.length, 2);
  assert.equal(m.pages[0].name, null);
  assert.deepEqual(m.findings, []);
  assert.deepEqual(m.details, { crawl_manifest: false, evidence_manifest: false });
});

test('formatValue and esc', () => {
  assert.equal(formatValue(286.4, 'ms'), '286 ms');
  assert.equal(formatValue(204800, 'bytes'), '200.0 KB');
  assert.equal(formatValue(0.0271, 'g'), '0.027 g');
  assert.equal(formatValue(null, 'ms'), 'n/a');
  assert.equal(esc(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});

test('writeReport writes only under workspaces/report/<source>, newest first, escaped and private-safe', (t) => {
  const { root, record } = fixture(t);
  const records = [
    record('run-20261223T000000Z-bbbbbbbb', '2026-12-23T00:00:00.000Z', { comparison: null }),
    record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z'),
    record('../../escape', '2026-12-25T00:00:00.000Z'),
  ];
  const before = new Set(fs.readdirSync(root));
  const result = writeReport(root, 'drupal-core', { records, now: new Date('2026-12-24T12:00:00Z') });
  assert.deepEqual(result, { dir: 'workspaces/report/drupal-core', index: 'workspaces/report/drupal-core/index.html', runs: 2, skipped: [{ run_id: '../../escape', error: 'not a run id' }] }, 'a run id that is not a run id is skipped and listed');
  assert.deepEqual(new Set(fs.readdirSync(root)), new Set([...before, 'workspaces']));
  assert.deepEqual(fs.readdirSync(path.join(root, 'workspaces')), ['report']);
  assert.deepEqual(fs.readdirSync(path.join(root, 'workspaces', 'report')), ['drupal-core']);
  const dir = path.join(root, result.dir);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'runs')).sort(), [
    'run-20261223T000000Z-bbbbbbbb.html', 'run-20261223T000000Z-bbbbbbbb.json', 'run-20261224T000000Z-aaaaaaaa.html', 'run-20261224T000000Z-aaaaaaaa.json',
  ]);
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'runs.json'), 'utf8'));
  assert.equal(index.generated_at, '2026-12-24T12:00:00.000Z');
  assert.deepEqual(index.runs.map((r) => r.run_id), ['run-20261224T000000Z-aaaaaaaa', 'run-20261223T000000Z-bbbbbbbb']);
  assert.equal(index.runs[0].crawl.violations, 1);

  const html = fs.readFileSync(path.join(dir, 'runs', 'run-20261224T000000Z-aaaaaaaa.html'), 'utf8');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'log messages are escaped');
  assert.match(html, /smoke: PASS to FAIL/, 'suite status changes are listed');
  assert.match(html, /smoke &gt; creates a Basic page/, 'new smoke failures are named');
  assert.match(html, /New warning \(php\): Undefined index/, 'new log messages are listed');
  assert.match(html, /<th scope="row"><a href="https:\/\/dequeuniversity\.com\/rules\/axe\/4\.14\/heading-order">heading-order<\/a> on <code>\/admin<\/code><\/th>/, 'the row header names rule and page');
  assert.match(html, /role="group" aria-labelledby="table-1" tabindex="0"/);
  assert.ok(!html.includes('<script>'), 'no raw script');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<caption id="table-\d+">Pages scanned by the axe crawl<\/caption>/);
  assert.match(html, /<th scope="col">Rule on page<\/th>/);
  assert.match(html, /href="\.\.\/\.\.\/\.\.\/runs\/drupal-core\/run-20261224T000000Z-aaaaaaaa\/run\.json"/);
  for (const file of [path.join(dir, 'index.html'), path.join(dir, 'runs.json'), ...fs.readdirSync(path.join(dir, 'runs')).map((f) => path.join(dir, 'runs', f))]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(!text.includes(SECRET) && !text.includes(SELECTOR), `${path.basename(file)} has no snippet or selector`);
    assert.ok(!text.includes('observatory-test') && !text.includes('8cT_mJr1x8D8bBmcbzgr'), `${path.basename(file)} has no test account or login token`);
  }
  const indexHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.match(indexHtml, /<time datetime="2026-12-24T00:00:00.000Z">2026-12-24 00:00:00 UTC<\/time>/, 'link text has seconds, so two runs in a minute differ');
  assert.match(indexHtml, /1 \(0 not in baseline\)/);
  const older = fs.readFileSync(path.join(dir, 'runs', 'run-20261223T000000Z-bbbbbbbb.html'), 'utf8');
  assert.match(older, /No earlier comparable run/);
});

test('smoke results that were not compared say so, and page reasons and reset tokens are cleaned', (t) => {
  const { root, record } = fixture(t);
  const r = record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z');
  r.comparison.smoke = null;
  r.suites.crawl.pages[1].reason = 'login failed for observatory-test at /user/login?pass-reset-token=abc123XYZ';
  const m = runModel(r, root);
  assert.equal(m.comparison.smoke, null);
  assert.equal(m.pages[1].reason, 'login failed for [test account] at /user/login?pass-reset-token=[redacted]');
  const result = writeReport(root, 'drupal-core', { records: [r] });
  const html = fs.readFileSync(path.join(root, result.dir, 'runs', `${r.run_id}.html`), 'utf8');
  assert.match(html, /fail now and did not before<\/h3>\n<p>Not compared\.<\/p>/);
});

test('a run folder whose run.json does not parse is listed, and its old pages go', (t) => {
  const { root, record } = fixture(t);
  const broken = path.join(root, 'workspaces', 'runs', 'drupal-core', 'run-20261224T030000Z-ffffffff');
  fs.mkdirSync(broken, { recursive: true });
  fs.writeFileSync(path.join(broken, 'run.json'), '{ not json');
  const oldPage = path.join(root, 'workspaces', 'report', 'drupal-core', 'runs', 'run-20261224T030000Z-ffffffff.html');
  fs.mkdirSync(path.dirname(oldPage), { recursive: true });
  fs.writeFileSync(oldPage, 'old');
  const result = writeReport(root, 'drupal-core', { records: [record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z')] });
  assert.deepEqual(result.skipped, [{ run_id: 'run-20261224T030000Z-ffffffff', error: 'run.json is missing or could not be read' }]);
  assert.ok(!fs.existsSync(oldPage));
});

test('one malformed record is skipped and listed; the others are written, and stale pages go', (t) => {
  const { root, record } = fixture(t);
  const good = record('run-20261224T000000Z-aaaaaaaa', '2026-12-24T00:00:00.000Z', { updates: { commits: {}, changed_areas: 'x' } });
  const bad = record('run-20261224T010000Z-cccccccc', '2026-12-24T01:00:00.000Z');
  bad.suites.crawl.pages = [null];
  const hostile = record('run-20261224T020000Z-dddddddd', '2026-12-24T02:00:00.000Z');
  hostile.comparison.previous_run_id = 'javascript:alert(1)';
  const stale = path.join(root, 'workspaces', 'report', 'drupal-core', 'runs', 'run-20260101T000000Z-eeeeeeee.html');
  fs.mkdirSync(path.dirname(stale), { recursive: true });
  fs.writeFileSync(stale, 'old');
  const result = writeReport(root, 'drupal-core', { records: [good, bad, hostile] });
  assert.equal(result.runs, 2);
  assert.deepEqual(result.skipped.map((x) => x.run_id), ['run-20261224T010000Z-cccccccc']);
  assert.ok(!fs.existsSync(stale), 'the page of a run with no record is removed');
  const html = fs.readFileSync(path.join(root, result.dir, 'runs', `${hostile.run_id}.html`), 'utf8');
  assert.ok(!html.includes('href="javascript'), 'a malformed previous run id is not a link');
  assert.match(fs.readFileSync(path.join(root, result.dir, 'index.html'), 'utf8'), /Not shown:<\/strong> 1 run records could not be read/);
});

test('CLI: report help and bad options', () => {
  const help = spawnSync(process.execPath, [CLI, 'report', '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /workspaces\/report\/<source>\/index\.html/);
  const bad = spawnSync(process.execPath, [CLI, 'report', '--yes'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown option: --yes/);
  const main = spawnSync(process.execPath, [CLI, '--help'], { encoding: 'utf8' });
  assert.match(main.stdout, /report {2,}Write the static HTML report/);
});
