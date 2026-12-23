/**
 * Compares an Observatory run with the previous comparable run of the same
 * source, and writes the short daily summary (docs/testing/RUN.md).
 *
 * Nothing here changes a run's status: that stays based on the tests. The
 * comparison only says what is new, what went away and what moved.
 */
import fs from 'node:fs';
import path from 'node:path';
import { compareRuns } from '../../tests/playwright/lib/evidence/compare.mjs';

/**
 * A lab value counts as changed when it moved by at least 20% and by at
 * least the floor for its unit. Lab values from one machine are noisy;
 * these are starting points, to be tuned from the run history.
 */
export const METRIC_NOISE = { relative: 0.2, floor: { ms: 50, bytes: 2048, count: 2, unitless: 0.02 } };
// Modelled emissions follow from transfer bytes and are not compared twice.
const COMPARED_KINDS = new Set(['browser-timing', 'resource-proxy']);
const SCANNED = new Set(['PASS', 'FAIL', 'INCONCLUSIVE']);
const LIST_LIMIT = 10;

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  catch {
    return null;
  }
};

const optionsOf = (record) => ({ crawl: Boolean(record.options?.crawl), lighthouse: Boolean(record.options?.lighthouse) });

/**
 * The latest earlier run of the same source with the same options whose
 * smoke suite ran. Runs with other options are not compared: their suites
 * and pages differ.
 */
export function previousComparable(records, current) {
  const want = JSON.stringify(optionsOf(current));
  // By start time: run ids sort by the second only, then by random hex.
  const started = (r) => r.started_at ?? '';
  return records
    .filter((r) => r?.run_id && r.run_id !== current.run_id && r.source?.id === current.source?.id && started(r) <= started(current))
    .filter((r) => SCANNED.has(r.suites?.smoke?.status) && JSON.stringify(optionsOf(r)) === want)
    .sort((a, b) => started(b).localeCompare(started(a)) || b.run_id.localeCompare(a.run_id))[0] ?? null;
}

/**
 * Outcome of each test in a Playwright JSON report, by title path:
 * 'failed', 'skipped' or 'passed'. Playwright marks a skipped spec ok, so
 * the test statuses decide.
 */
export function testOutcomes(report) {
  const outcomes = new Map();
  const walk = (suite, titles) => {
    const here = suite.title ? [...titles, suite.title] : titles;
    for (const spec of suite.specs ?? []) {
      const title = [...here, spec.title].join(' > ');
      const skipped = (spec.tests ?? []).length > 0 && spec.tests.every((t) => t.status === 'skipped');
      const outcome = spec.ok === false ? 'failed' : skipped ? 'skipped' : 'passed';
      if (outcomes.get(title) !== 'failed') {
        outcomes.set(title, outcome);
      }
    }
    for (const child of suite.suites ?? []) {
      walk(child, here);
    }
  };
  for (const suite of report?.suites ?? []) {
    walk(suite, []);
  }
  return outcomes;
}

/** Median value per measurement name and page, for the kinds compared. */
function metricsOf(manifest) {
  const values = new Map();
  for (const m of manifest?.measurements ?? []) {
    if (!COMPARED_KINDS.has(m.kind) || typeof m.value !== 'number') {
      continue;
    }
    const page = m.parameters?.page_path ?? m.scenario_id ?? null;
    const key = `${m.name}\0${page}`;
    if (!values.has(key)) {
      values.set(key, { name: m.name, page, unit: m.unit, values: [] });
    }
    values.get(key).values.push(m.value);
  }
  const median = (list) => {
    const sorted = [...list].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  return new Map([...values].map(([key, v]) => [key, { name: v.name, page: v.page, unit: v.unit, value: median(v.values) }]));
}

/** Metrics that moved beyond the noise threshold, largest relative change first. */
export function metricChanges(before, now, noise = METRIC_NOISE) {
  const earlier = metricsOf(before);
  const changes = [];
  for (const [key, m] of metricsOf(now)) {
    const was = earlier.get(key);
    if (!was || was.unit !== m.unit) {
      continue;
    }
    const delta = m.value - was.value;
    const relative = was.value === 0 ? (delta === 0 ? 0 : Infinity) : delta / was.value;
    const floor = noise.floor[m.unit] ?? 0;
    if (Math.abs(relative) >= noise.relative && Math.abs(delta) >= floor) {
      changes.push({ name: m.name, page: m.page, unit: m.unit, before: was.value, now: m.value, change: Number.isFinite(relative) ? Math.round(relative * 1000) / 10 : null });
    }
  }
  return changes.sort((a, b) => Math.abs(b.change ?? Infinity) - Math.abs(a.change ?? Infinity));
}

/**
 * New and resolved axe findings between two manifests, grouped. Only the
 * previous run is compared with, so a finding that comes back after it
 * was resolved counts as new.
 */
function findingChanges(before, now) {
  const comparison = compareRuns(before, now);
  const result = new Map([...before.findings, ...now.findings].map((f) => [f.finding_id, f.result]));
  const counts = {};
  // Grouped by rule, scenario and result: one rule often matches several
  // elements of a page. Violations first, then the largest groups.
  const listed = { new: new Map(), resolved: new Map() };
  for (const f of comparison.findings) {
    counts[f.classification] = (counts[f.classification] ?? 0) + 1;
    const groups = listed[f.classification];
    if (groups) {
      const item = { rule_id: f.rule_id, scenario_id: f.scenario_id, result: result.get(f.current_finding_id ?? f.baseline_finding_id) ?? null, count: 0 };
      const key = `${item.result}\0${item.rule_id}\0${item.scenario_id}`;
      groups.set(key, groups.get(key) ?? item).get(key).count++;
    }
  }
  const order = (a, b) => (a.result === 'violation' ? 0 : 1) - (b.result === 'violation' ? 0 : 1) || b.count - a.count;
  return {
    comparable: comparison.comparable,
    differences: comparison.differences,
    counts,
    ...Object.fromEntries(Object.entries(listed).map(([k, groups]) => [k, [...groups.values()].sort(order)])),
  };
}

/** Log messages compared without numbers, so /node/4 and /node/5 are one message. */
const logKey = (e) => `${e.severity}\0${e.type}\0${e.message.replace(/\d+/g, 'N')}`;

/**
 * What changed since the previous comparable run.
 *
 * @param {object} previous  the earlier run record
 * @param {object} current   this run's record
 * @param {string} root      repository root (record paths are relative to it)
 */
export function compareRecords(previous, current, root) {
  const notes = [];
  const suites = [];
  for (const name of ['smoke', 'evidence', 'crawl']) {
    const before = previous.suites?.[name]?.status ?? null;
    const now = current.suites?.[name]?.status ?? null;
    if (before !== now) {
      suites.push({ name, before, now });
    }
  }
  const lhBefore = previous.suites?.evidence?.lighthouse?.status ?? null;
  const lhNow = current.suites?.evidence?.lighthouse?.status ?? null;
  if (lhBefore !== lhNow) {
    suites.push({ name: 'lighthouse', before: lhBefore, now: lhNow });
  }

  // Smoke tests that failed now and not before, and the reverse.
  let smoke = null;
  const reports = [previous, current].map((r) => (r.suites?.smoke?.results ? readJson(path.join(root, r.suites.smoke.results)) : null));
  if (reports.every(Boolean)) {
    const [was, is] = reports.map(testOutcomes);
    smoke = {
      new_failures: [...is].filter(([t, o]) => o === 'failed' && was.get(t) !== 'failed').map(([t]) => t).sort(),
      // Only tests that ran and passed: a skipped or missing test is not fixed.
      fixed: [...was].filter(([t, o]) => o === 'failed' && is.get(t) === 'passed').map(([t]) => t).sort(),
    };
  }
  else {
    notes.push('Smoke test results of one of the runs are missing; test failures were not compared.');
  }

  // Findings and lab metrics, per suite with an evidence manifest in both runs.
  const findings = {};
  let metrics = [];
  for (const name of ['evidence', 'crawl']) {
    const files = [previous, current].map((r) => r.suites?.[name]?.manifest);
    if (!files.every(Boolean)) {
      continue;
    }
    const [before, now] = files.map((f) => readJson(path.join(root, f)));
    if (!before || !now) {
      notes.push(`The ${name} manifest of ${before ? 'this' : 'the previous'} run is missing; its findings were not compared.`);
      continue;
    }
    findings[name] = findingChanges(before, now);
    if (findings[name].comparable) {
      metrics = metrics.concat(metricChanges(before, now).map((m) => ({ suite: name, ...m })));
    }
    else {
      notes.push(`${name}: not comparable (${findings[name].differences.map((d) => `${d.field} ${d.baseline} -> ${d.current}`).join('; ')}); findings are counted as not comparable in run.json and metrics are not compared.`);
    }
  }

  // A new installation starts with empty caches; a reused one does not.
  const install = (r) => (r.installation ? (r.installation.reused ? 'reused' : 'created') : null);
  const installations = { before: install(previous), now: install(current) };
  if (metrics.length && installations.before && installations.now && installations.before !== installations.now) {
    notes.push(`The previous run's installation was ${installations.before} and this run's ${installations.now}; a new site starts with empty caches, so metric changes may come from that.`);
  }

  // Drupal's log: new kinds of message, errors first.
  let log = null;
  if (previous.site_log?.available && current.site_log?.available) {
    const seen = new Set(previous.site_log.entries.map(logKey));
    log = {
      errors: { before: previous.site_log.errors, now: current.site_log.errors },
      warnings: { before: previous.site_log.warnings, now: current.site_log.warnings },
      new_messages: current.site_log.entries.filter((e) => !seen.has(logKey(e))),
    };
  }
  else {
    notes.push('Drupal\'s log was not recorded in both runs; log messages were not compared.');
  }

  return {
    previous_run_id: previous.run_id,
    previous_commit: previous.source?.commit ?? null,
    current_commit: current.source?.commit ?? null,
    noise: METRIC_NOISE,
    installations,
    suites,
    smoke,
    findings,
    metrics: metrics.sort((a, b) => Math.abs(b.change ?? Infinity) - Math.abs(a.change ?? Infinity)),
    log,
    notes,
  };
}

const short = (sha) => (sha ? sha.slice(0, 12) : 'unknown');
const oneLine = (text) => String(text).replace(/\s+/g, ' ').trim();
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const formatValue = (value, unit) => (unit === 'ms' ? `${Math.round(value)} ms` : unit === 'bytes' ? `${Math.round(value / 1024)} KB` : `${Math.round(value * 1000) / 1000}${unit === 'count' ? '' : ` ${unit}`}`);

/** The short daily summary, in Markdown. */
export function formatDailySummary(record) {
  const s = record.suites ?? {};
  const c = record.comparison;
  const lines = [`# Observatory run ${record.run_id}: ${record.status}`, ''];
  lines.push(`Drupal ${record.source?.requested_ref ?? ''} at \`${short(record.source?.commit)}\`, ${record.completed_at ?? record.started_at}.` +
    (record.installation ? ` Installation ${record.installation.reused ? 'reused' : 'created'}.` : '') +
    (c ? ` Compared with ${c.previous_run_id} at \`${short(c.previous_commit)}\`.` : ' No earlier run with the same options to compare with.'));
  if (record.updates) {
    lines.push(`Upstream: ${plural(record.updates.commit_count, 'commit')} since \`${short(record.updates.since)}\`.`);
  }

  lines.push('', '## Results', '');
  const smoke = s.smoke?.counts;
  lines.push(`- Smoke: ${s.smoke?.status ?? 'not run'}${smoke ? ` (${smoke.passed} passed, ${smoke.failed} failed, ${smoke.skipped} skipped)` : ''}`);
  lines.push(`- Evidence: ${s.evidence?.status ?? 'not run'}${s.evidence?.lighthouse ? `, Lighthouse ${s.evidence.lighthouse.status}` : ''}`);
  if (s.crawl) {
    const t = s.crawl.totals;
    lines.push(`- Axe crawl: ${s.crawl.status}${t ? `, ${t.scanned} of ${t.planned} pages, ${plural(t.violations, 'violation')}, ${t.new} not in the baseline` : ''}`);
  }
  if (record.site_log) {
    lines.push(`- Drupal log: ${record.site_log.available ? `${plural(record.site_log.errors, 'error')}, ${plural(record.site_log.warnings, 'warning')}` : 'not recorded (no dblog)'}`);
  }
  const failed = record.stages?.filter((stage) => ['INFRASTRUCTURE_ERROR', 'warning'].includes(stage.status)) ?? [];
  for (const stage of failed) {
    lines.push(`- Stage ${stage.name}: ${stage.status}${stage.detail ? `: ${oneLine(stage.detail).slice(0, 300)}` : ''}`);
  }

  if (c) {
    lines.push('', '## Since the previous run', '');
    const before = lines.length;
    for (const suite of c.suites) {
      lines.push(`- ${suite.name}: ${suite.before ?? 'not run'} -> ${suite.now ?? 'not run'}`);
    }
    for (const title of c.smoke?.new_failures ?? []) {
      lines.push(`- New test failure: ${title}`);
    }
    for (const title of c.smoke?.fixed ?? []) {
      lines.push(`- Passing again: ${title}`);
    }
    for (const [suite, f] of Object.entries(c.findings)) {
      const n = f.counts;
      if (n.new || n.resolved || n.changed || n.unverified) {
        lines.push(`- ${suite} findings: ${n.new ?? 0} new, ${n.resolved ?? 0} resolved` +
          (n.changed ? `, ${n.changed} with another impact` : '') +
          (n.unverified ? `, ${n.unverified} not checked (their page did not run)` : ''));
        for (const item of f.new.slice(0, LIST_LIMIT)) {
          lines.push(`  - ${item.result ?? 'finding'} ${item.rule_id} on ${item.scenario_id}${item.count > 1 ? ` (x${item.count})` : ''}`);
        }
        if (f.new.length > LIST_LIMIT) {
          lines.push(`  - and ${f.new.length - LIST_LIMIT} more groups in run.json`);
        }
      }
    }
    for (const m of c.metrics.slice(0, LIST_LIMIT * 2)) {
      lines.push(`- ${m.name} on ${m.page}: ${formatValue(m.before, m.unit)} -> ${formatValue(m.now, m.unit)}${m.change === null ? '' : ` (${m.change > 0 ? '+' : ''}${m.change}%)`}`);
    }
    if (c.metrics.length > LIST_LIMIT * 2) {
      lines.push(`- and ${c.metrics.length - LIST_LIMIT * 2} more metric changes in run.json`);
    }
    if (c.log && c.log.errors.now !== c.log.errors.before) {
      lines.push(`- Drupal log errors: ${c.log.errors.before} -> ${c.log.errors.now}`);
    }
    for (const e of c.log?.new_messages.slice(0, LIST_LIMIT) ?? []) {
      lines.push(`- New log message: ${e.severity} ${e.type}: ${e.message.slice(0, 160)}${e.count > 1 ? ` (x${e.count})` : ''}`);
    }
    if ((c.log?.new_messages.length ?? 0) > LIST_LIMIT) {
      lines.push(`- and ${c.log.new_messages.length - LIST_LIMIT} more new log messages in run.json`);
    }
    if (lines.length === before) {
      lines.push(c.notes.length
        ? '- No changes found in what could be compared; the notes below say what could not be.'
        : `- No changes beyond the noise threshold (${METRIC_NOISE.relative * 100}% and a floor per unit).`);
    }
    for (const note of c.notes) {
      lines.push(`- Note: ${note}`);
    }
  }

  if (record.updates?.commits?.length) {
    lines.push('', '## Upstream commits', '');
    for (const commit of record.updates.commits.slice(0, LIST_LIMIT)) {
      lines.push(`- \`${short(commit.commit)}\` ${commit.subject}`);
    }
    if (record.updates.commits.length > LIST_LIMIT) {
      lines.push(`- and ${record.updates.commit_count - LIST_LIMIT} more`);
    }
  }
  lines.push('', `Record: \`${record.record}\``);
  return `${lines.join('\n')}\n`;
}
