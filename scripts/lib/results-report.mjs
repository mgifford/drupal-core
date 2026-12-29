/**
 * The static report: plain HTML pages and JSON files, written from the
 * results model of every run of a source.
 *
 *   workspaces/report/<source>/index.html        all runs, newest first
 *   workspaces/report/<source>/runs.json         the same list, machine-readable
 *   workspaces/report/<source>/runs/<run>.html   one run in full
 *   workspaces/report/<source>/runs/<run>.json   that run's results model
 *
 * It stays under workspaces/, which is not committed (decision D6).
 */

import fs from 'node:fs';
import path from 'node:path';
import { MODEL_VERSION, RUN_ID, indexEntry, runModel } from './results-model.mjs';
import { readRunRecords } from './run.mjs';

export const REPORT_SCHEMA_VERSION = 1;

export function reportDir(root, sourceId) {
  return path.join(root, 'workspaces', 'report', sourceId);
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** A link only for an http(s) URL; anything else is shown as text. */
function link(url, text) {
  return /^https?:\/\//.test(url ?? '') ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text);
}

/** A link to another run's page, only for a well-formed run id. */
function runLink(runId) {
  return RUN_ID.test(runId ?? '') ? `<a href="${esc(runId)}.html">${esc(runId)}</a>` : esc(runId ?? NA);
}

const NA = 'n/a';

function num(value, digits = 0) {
  return Number.isFinite(value) ? value.toLocaleString('en', { maximumFractionDigits: digits, minimumFractionDigits: digits }) : NA;
}

export function formatValue(value, unit) {
  if (!Number.isFinite(value)) {
    return NA;
  }
  switch (unit) {
    case 'ms':
      return `${num(value)} ms`;
    case 'bytes':
      return `${num(value / 1024, 1)} KB`;
    case 'g':
      return `${num(value, 3)} g`;
    default:
      return num(value, Number.isInteger(value) ? 0 : 3);
  }
}

function when(iso) {
  if (!iso) {
    return NA;
  }
  const shown = iso.replace('T', ' ').replace(/(\.\d+)?Z$/, ' UTC');
  return `<time datetime="${esc(iso)}">${esc(shown)}</time>`;
}

const short = (commit) => (commit ? commit.slice(0, 12) : null);

let tableCount = 0;

/**
 * A captioned table in a scrollable group that keyboard users can reach.
 * The first cell of each row is its row header, so it should identify it.
 */
function table(caption, head, rows, { numeric = [] } = {}) {
  if (!rows.length) {
    return `<p>${esc(caption)}: none.</p>`;
  }
  const id = `table-${++tableCount}`;
  const cls = (i) => (numeric.includes(i) ? ' class="num"' : '');
  return `<div class="table-wrap" role="group" aria-labelledby="${id}" tabindex="0">
<table>
<caption id="${id}">${esc(caption)}</caption>
<thead><tr>${head.map((h, i) => `<th scope="col"${cls(i)}>${esc(h)}</th>`).join('')}</tr></thead>
<tbody>
${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td${cls(i)}>${c}</td>`)).join('')}</tr>`).join('\n')}
</tbody>
</table>
</div>`;
}

const STYLE = `
:root { color-scheme: light dark; font-family: system-ui, sans-serif; line-height: 1.5;
  --bg: #ffffff; --fg: #1b1b1b; --link: #0645ad; --line: #767676; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #121212; --fg: #ececec; --link: #9cc3ff; --line: #8a8a8a; }
}
body { margin: 0 auto; max-width: 75rem; padding: 0 1rem 2rem; background: var(--bg); color: var(--fg); }
a { color: var(--link); }
header { border-bottom: 1px solid var(--line); padding: 0.5rem 0; }
.skip { position: absolute; left: -100vw; }
.skip:focus { left: 1rem; top: 0.5rem; padding: 0.5rem; background: var(--bg); color: var(--fg); }
:focus-visible { outline: 3px solid var(--link); outline-offset: 2px; }
.table-wrap { overflow-x: auto; margin: 1rem 0; }
table { border-collapse: collapse; min-width: 100%; }
caption { text-align: left; font-weight: bold; padding: 0.25rem 0; }
th, td { border: 1px solid var(--line); padding: 0.25rem 0.5rem; text-align: left; vertical-align: top; }
th[scope="row"] { font-weight: normal; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.25rem 1rem; }
dt { font-weight: bold; }
dd { margin: 0; }
code { overflow-wrap: anywhere; }
`;

function page({ title, crumbs, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header><p>Drupal Quality Observatory: static report</p></header>
${crumbs ? `<nav aria-label="Breadcrumb"><p>${crumbs}</p></nav>` : ''}
<main id="main" tabindex="-1">
${body}
</main>
</body>
</html>
`;
}

function indexPage(sourceId, models, skipped) {
  tableCount = 0;
  const rows = models.map((m) => {
    const e = indexEntry(m);
    return [
      `<a href="runs/${esc(m.run_id)}.html">${when(m.started_at)}</a>`,
      `<strong>${esc(m.status)}</strong>`,
      e.commit ? `<code>${esc(short(e.commit))}</code>` : NA,
      e.smoke ? `${num(e.smoke.passed)} passed, ${num(e.smoke.failed)} failed` : NA,
      e.crawl ? `${num(e.crawl.scanned)} of ${num(e.crawl.planned)}` : NA,
      e.crawl ? `${num(e.crawl.violations)} (${num(e.crawl.not_in_baseline)} not in baseline)` : NA,
      esc(e.lighthouse ?? NA),
      e.log ? `${num(e.log.errors)} / ${num(e.log.warnings)}` : NA,
      e.metric_changes === null ? NA : num(e.metric_changes),
    ];
  });
  const body = `<h1>Observatory runs: ${esc(sourceId)}</h1>
<p>${models.length} runs, newest first. Machine-readable: <a href="runs.json">runs.json</a>; each run also has its own JSON file.</p>
${skipped.length ? `<p><strong>Not shown:</strong> ${skipped.length} run records could not be read: ${skipped.map((s) => `<code>${esc(s.run_id)}</code>`).join(', ')}.</p>` : ''}
${table('All runs', ['Run started', 'Status', 'Commit', 'Smoke tests', 'Pages scanned', 'Axe violations', 'Lighthouse', 'Log errors / warnings', 'Metric changes'], rows, { numeric: [8] })}`;
  return page({ title: `Observatory runs: ${sourceId}`, body });
}

function list(items) {
  return items.length ? `<ul>\n${items.map((i) => `<li>${i}</li>`).join('\n')}\n</ul>` : '<p>None.</p>';
}

/** New and resolved findings of one suite, or why they were not compared. */
function findingChanges(label, f) {
  if (!f) {
    return `<h3>${esc(label)} findings</h3>\n<p>Not compared.</p>`;
  }
  if (!f.comparable) {
    const why = f.differences.map((d) => `<code>${esc(d.field)}</code> was ${esc(JSON.stringify(d.previous))}, now ${esc(JSON.stringify(d.current))}`);
    return `<h3>${esc(label)} findings</h3>\n<p>Not compared: the two runs differ in what was measured.</p>\n${list(why)}`;
  }
  const groups = (g) => g.map((x) => `${esc(x.result)} <code>${esc(x.rule_id)}</code> on ${esc(x.scenario_id)} (${num(x.count)})`);
  return `<h3>${esc(label)} findings: new</h3>\n${list(groups(f.new))}\n<h3>${esc(label)} findings: resolved</h3>\n${list(groups(f.resolved))}`;
}

function sincePrevious(c) {
  if (!c) {
    return '<p>No earlier comparable run, so nothing was compared.</p>';
  }
  const suites = c.suites.map((s) => `${esc(s.name)}: ${esc(s.before ?? 'not run')} to ${esc(s.now ?? 'not run')}`);
  const log = c.log ? [
    `Errors: ${num(c.log.errors?.before)} to ${num(c.log.errors?.now)}; warnings: ${num(c.log.warnings?.before)} to ${num(c.log.warnings?.now)}`,
    ...c.log.new_messages.map((e) => `New ${esc(e.severity)} (${esc(e.type)}): ${esc(e.message)}`),
  ] : ['Not compared.'];
  return `<p>Compared with ${runLink(c.previous_run_id)}.</p>
<h3>Suite status changes</h3>
${list(suites)}
<h3>Smoke tests that fail now and did not before</h3>
${c.smoke ? list(c.smoke.new_failures.map(esc)) : '<p>Not compared.</p>'}
<h3>Smoke tests fixed since</h3>
${c.smoke ? list(c.smoke.fixed.map(esc)) : '<p>Not compared.</p>'}
${findingChanges('Crawl', c.findings.crawl)}
${findingChanges('Evidence', c.findings.evidence)}
${table('Metric changes beyond the noise threshold', ['Metric on page', 'Before', 'Now', 'Change'], c.metrics.map((x) => [
    `<code>${esc(x.name)}</code> on ${esc(x.page)}`, formatValue(x.before, x.unit), formatValue(x.now, x.unit), x.change === null ? 'new' : `${num(x.change, 1)}%`,
  ]), { numeric: [1, 2, 3] })}
<h3>Drupal log</h3>
${list(log)}
<h3>Notes</h3>
${list(c.notes.map(esc))}`;
}

function runPage(m, root, outDir) {
  tableCount = 0;
  const rel = (file) => (file ? path.relative(outDir, path.join(root, file)).split(path.sep).join('/') : null);
  const s = m.suites;
  const totals = s.crawl?.totals;

  const facts = `<dl>
<dt>Status</dt><dd><strong>${esc(m.status)}</strong>, exit ${esc(m.exit_code ?? NA)}</dd>
<dt>Drupal commit</dt><dd>${m.source.commit ? link(m.source.commit_url, short(m.source.commit)) : NA} (${esc(m.source.requested_ref ?? NA)})</dd>
<dt>Started</dt><dd>${when(m.started_at)}</dd>
<dt>Duration</dt><dd>${Number.isFinite(m.duration_ms) ? `${num(m.duration_ms / 1000)} seconds` : NA}</dd>
<dt>Site</dt><dd>${m.installation ? `${esc(m.installation.reused ? 'reused' : 'created')}, ${esc(m.installation.install_profile ?? NA)} profile, PHP ${esc(m.installation.php_version ?? NA)}, ${esc(m.installation.database?.type ?? NA)} ${esc(m.installation.database?.version ?? '')}` : NA}</dd>
<dt>Files</dt><dd>${m.files.record ? `<a href="${esc(rel(m.files.record))}">run.json</a>, <a href="${esc(rel(m.files.summary))}">summary.md</a>, ` : ''}<a href="${esc(m.run_id)}.json">results model (JSON)</a></dd>
</dl>`;

  const results = list([
    `Smoke tests: <strong>${esc(s.smoke?.status ?? 'not run')}</strong>${s.smoke?.counts ? ` (${num(s.smoke.counts.passed)} passed, ${num(s.smoke.counts.failed)} failed, ${num(s.smoke.counts.skipped)} skipped)` : ''}`,
    `Evidence: <strong>${esc(s.evidence?.status ?? 'not run')}</strong>, Lighthouse <strong>${esc(s.evidence?.lighthouse ?? 'not run')}</strong>`,
    `Axe crawl: <strong>${esc(s.crawl?.status ?? 'not run')}</strong>${totals ? `, ${num(totals.scanned)} of ${num(totals.planned)} pages, ${num(totals.violations)} violations, ${num(totals.new)} not in the baseline` : ''}`,
    `Drupal log: ${m.log?.available ? `${num(m.log.errors)} errors, ${num(m.log.warnings)} warnings` : 'not read'}`,
  ]);

  const upstream = m.upstream ? `<p>${num(m.upstream.commit_count)} upstream commits since <code>${esc(short(m.upstream.since) ?? NA)}</code>.</p>
${list(m.upstream.commits.map((u) => `<code>${esc(short(u.commit))}</code> ${esc(u.subject)}`))}` : '<p>Not recorded.</p>';

  const pages = table('Pages scanned by the axe crawl', ['Page', 'Path', 'HTTP', 'Violations', 'Not in baseline', 'Needs review (elements)', 'Requests', 'Transferred', 'CO2e (modelled)'], m.pages.map((p) => [
    esc(p.name ?? p.path), `<code>${esc(p.path)}</code>`, esc(p.http_status ?? NA), num(p.violations), num(p.new), num(p.needs_review_elements),
    num(p.requests), formatValue(p.transfer_bytes, 'bytes'), formatValue(p.co2e_grams, 'g'),
  ]), { numeric: [2, 3, 4, 5, 6, 7, 8] });

  const isNew = (v) => (v === null ? 'not compared' : (v ? 'yes' : 'no'));
  const findings = table('Axe findings, grouped by page, rule and result', ['Rule on page', 'Result', 'Impact', 'WCAG', 'Elements', 'New since previous run', 'Suite'], m.findings.map((f) => [
    `${link(f.rule_url, f.rule_id)} on <code>${esc(f.page_path ?? f.scenario_id)}</code>`, esc(f.result), esc(f.impact ?? NA), esc(f.wcag.join(', ') || NA),
    num(f.elements), isNew(f.new_since_previous), esc(f.suite),
  ]), { numeric: [4] });

  const metricNames = [...new Set(m.lighthouse.flatMap((l) => Object.keys(l.metrics)))];
  const lighthouse = table('Lighthouse lab values (median run)', ['Page', 'Preset', ...metricNames.map((n) => n.replace(/_/g, ' '))], m.lighthouse.map((l) => [
    `<code>${esc(l.page_path ?? l.page_id)}</code>`, esc(l.preset ?? NA), ...metricNames.map((n) => formatValue(l.metrics[n]?.value, l.metrics[n]?.unit)),
  ]), { numeric: metricNames.map((_, i) => i + 2) });

  const log = m.log?.available ? table('Drupal log entries during the suites', ['Message', 'Severity', 'Type', 'Count'], m.log.entries.map((e) => [
    esc(e.message), esc(e.severity), esc(e.type), num(e.count),
  ]), { numeric: [3] }) : '<p>The Drupal log was not read.</p>';

  const stages = table('Run stages', ['Stage', 'Status', 'Seconds', 'Detail'], m.stages.map((st) => [
    esc(st.name), esc(st.status), num((st.duration_ms ?? 0) / 1000, 1), esc(st.detail ?? ''),
  ]), { numeric: [2] });

  const missing = [!m.details.crawl_manifest && s.crawl ? 'the crawl manifest' : null, !m.details.evidence_manifest && s.evidence ? 'the evidence manifest' : null].filter(Boolean);
  const body = `<h1>Run ${when(m.started_at)}: ${esc(m.status)}</h1>
${missing.length ? `<p><strong>Incomplete:</strong> ${esc(missing.join(' and '))} could not be read, so pages, findings or Lighthouse values may be missing.</p>` : ''}
${facts}
<h2>Results</h2>
${results}
<h2>Since the previous run</h2>
${sincePrevious(m.comparison)}
<h2>Upstream changes</h2>
${upstream}
<h2>Pages</h2>
${pages}
<h2>Findings</h2>
<p>Snippets and selectors are left out; they are in the local evidence artifacts.</p>
${findings}
<h2>Lighthouse</h2>
${lighthouse}
<h2>Drupal log</h2>
${log}
${m.notes.length ? `<h2>Notes</h2>\n${list(m.notes.map(esc))}` : ''}
<h2>Stages</h2>
${stages}`;
  return page({ title: `Observatory run ${m.run_id}: ${m.status}`, crumbs: '<a href="../index.html">All runs</a>', body });
}

function writeFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

/**
 * Writes the static report of every run of a source. A record that cannot
 * be read or turned into a page is skipped and listed, so one bad record
 * does not stop the rest. Pages of runs not written this time are removed.
 *
 * @returns {{dir: string, index: string, runs: number, skipped: Array}} paths relative to root
 */
export function writeReport(root, sourceId, { records = readRunRecords(root, sourceId), now = new Date() } = {}) {
  const dir = reportDir(root, sourceId);
  const runsDir = path.join(dir, 'runs');
  const models = [];
  const skipped = [];
  for (const r of records) {
    const runId = typeof r?.run_id === 'string' ? r.run_id : null;
    if (!runId || !RUN_ID.test(runId)) {
      skipped.push({ run_id: String(runId), error: 'not a run id' });
      continue;
    }
    try {
      const m = runModel(r, root);
      const html = runPage(m, root, runsDir);
      writeFile(path.join(runsDir, `${m.run_id}.json`), `${JSON.stringify(m, null, 2)}\n`);
      writeFile(path.join(runsDir, `${m.run_id}.html`), html);
      models.push(m);
    }
    catch (error) {
      skipped.push({ run_id: runId, error: error.message });
    }
  }
  // A run folder whose run.json is missing or does not parse never
  // reached the records; list it too.
  const recordsDir = path.join(root, 'workspaces', 'runs', sourceId);
  const seen = new Set([...models.map((m) => m.run_id), ...skipped.map((s) => s.run_id)]);
  for (const d of fs.existsSync(recordsDir) ? fs.readdirSync(recordsDir) : []) {
    if (RUN_ID.test(d) && !seen.has(d)) {
      skipped.push({ run_id: d, error: 'run.json is missing or could not be read' });
    }
  }
  models.sort((a, b) => (b.started_at ?? '').localeCompare(a.started_at ?? ''));
  // Only pages of runs written now stay; a skipped run's older page may
  // predate the current redaction, so it goes too.
  const kept = new Set(models.map((m) => m.run_id));
  for (const file of fs.existsSync(runsDir) ? fs.readdirSync(runsDir) : []) {
    const id = file.replace(/\.(html|json)$/, '');
    if (id !== file && RUN_ID.test(id) && !kept.has(id)) {
      fs.rmSync(path.join(runsDir, file));
    }
  }
  writeFile(path.join(dir, 'runs.json'), `${JSON.stringify({
    schema_version: REPORT_SCHEMA_VERSION,
    model_version: MODEL_VERSION,
    source: sourceId,
    generated_at: now.toISOString(),
    runs: models.map(indexEntry),
    skipped,
  }, null, 2)}\n`);
  writeFile(path.join(dir, 'index.html'), indexPage(sourceId, models, skipped));
  const relDir = path.relative(root, dir);
  return { dir: relDir, index: path.join(relDir, 'index.html'), runs: models.length, skipped };
}

export function formatStaticReport(result) {
  const lines = [`Static report: ${result.index} (${result.runs} runs)`, `Runs index: ${path.join(result.dir, 'runs.json')}`];
  for (const s of result.skipped ?? []) {
    lines.push(`Skipped ${s.run_id}: ${s.error}`);
  }
  return lines.join('\n');
}
