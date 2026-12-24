/**
 * One results model per run, built from its run record and the evidence
 * manifests the record names. The static report and the Drupal results site
 * both show this model, so they always agree.
 *
 * The model leaves out what may hold private page content: axe HTML
 * snippets and selectors (the manifests mark them private because they can
 * contain form tokens), screenshots, traces, and the test account, whose
 * name is replaced wherever a stage detail, note or log message has it.
 * One-time login and password reset links in log messages are redacted.
 * Findings are grouped by scenario (one page), rule and result, with a
 * count of matching elements.
 */

import fs from 'node:fs';
import path from 'node:path';

export const MODEL_VERSION = 1;
export const RUN_ID = /^run-[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}$/;

const UPSTREAM_COMMIT_URL = 'https://git.drupalcode.org/project/drupal/-/commit/';

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  catch {
    return null;
  }
}

const arr = (value) => (Array.isArray(value) ? value : []);

/** "axe crawl (installed): Admin dashboard (/admin)" gives "/admin". */
export function pathFromTitle(title) {
  return /\((\/[^)]*)\)\s*$/.exec(title ?? '')?.[1] ?? null;
}

/** "axe crawl (installed): Admin dashboard (/admin)" gives "Admin dashboard". */
export function pageName(title) {
  return (title ?? '').replace(/^[^:]*:\s*/, '').replace(/\s*\(\/[^)]*\)\s*$/, '') || null;
}

/**
 * A text cleaner for one record: the test account name becomes
 * "[test account]", and one-time login and reset links lose their token.
 */
export function cleaner(record) {
  const account = record.installation?.test_account;
  return (text) => {
    if (typeof text !== 'string') {
      return text ?? null;
    }
    let out = text
      .replace(/\/user\/reset\/\d+\/\d+\/[A-Za-z0-9_-]+(\/login)?/g, '/user/reset/[redacted]')
      .replace(/\/user\/(\d+)\/cancel\/confirm\/\d+\/[A-Za-z0-9_-]+/g, '/user/$1/cancel/confirm/[redacted]')
      .replace(/pass-reset-token=[^&\s"']+/g, 'pass-reset-token=[redacted]');
    if (account) {
      out = out.split(account).join('[test account]');
    }
    return out;
  };
}

function measurementsByScenario(manifest) {
  const by = new Map();
  for (const m of arr(manifest?.measurements)) {
    if (!by.has(m.scenario_id)) {
      by.set(m.scenario_id, {});
    }
    by.get(m.scenario_id)[m.name] = { value: m.value, unit: m.unit };
  }
  return by;
}

const groupKey = (result, ruleId, scenarioId) => `${result}\0${ruleId}\0${scenarioId}`;

/**
 * Findings grouped by scenario, rule and result; no snippets or selectors.
 * `new_since_previous` is null when this suite was not compared.
 */
function groupFindings(manifest, suite, compared) {
  const isNew = compared ? new Set(compared.new.map((g) => groupKey(g.result, g.rule_id, g.scenario_id))) : null;
  const groups = new Map();
  for (const f of arr(manifest?.findings)) {
    if (typeof f?.rule_id !== 'string') {
      continue;
    }
    const key = groupKey(f.result, f.rule_id, f.scenario_id);
    if (!groups.has(key)) {
      groups.set(key, {
        suite,
        scenario_id: f.scenario_id ?? null,
        page_path: typeof f.url === 'string' ? f.url : null,
        rule_id: f.rule_id,
        rule_url: typeof f.rule_url === 'string' ? f.rule_url : null,
        result: f.result ?? null,
        impact: f.impact ?? null,
        wcag: arr(f.wcag_candidates).map(String),
        message: typeof f.message === 'string' ? f.message : null,
        elements: 0,
        new_since_previous: isNew ? isNew.has(key) : null,
      });
    }
    groups.get(key).elements++;
  }
  const order = (a, b) => (a.result === 'violation' ? 0 : 1) - (b.result === 'violation' ? 0 : 1)
    || (a.page_path ?? '').localeCompare(b.page_path ?? '')
    || a.rule_id.localeCompare(b.rule_id);
  return [...groups.values()].sort(order);
}

function crawlPages(record, manifest, findings, clean) {
  const scenarios = new Map();
  for (const s of arr(manifest?.scenarios)) {
    const p = pathFromTitle(s.title);
    if (p) {
      scenarios.set(p, s);
    }
  }
  const measured = measurementsByScenario(manifest);
  const value = (m, name) => m?.[name]?.value ?? null;
  return arr(record.suites?.crawl?.pages).map((page) => {
    const scenario = scenarios.get(page.path) ?? null;
    const m = scenario ? measured.get(scenario.scenario_id) : null;
    const own = scenario ? findings.filter((f) => f.scenario_id === scenario.scenario_id) : [];
    return {
      path: page.path,
      name: scenario ? pageName(scenario.title) : null,
      scenario_id: scenario?.scenario_id ?? null,
      status: page.status,
      http_status: page.http_status ?? null,
      reason: clean(page.reason),
      violations: page.violations ?? 0,
      new: page.new ?? 0,
      needs_review_elements: own.filter((f) => f.result === 'needs-review').reduce((n, f) => n + f.elements, 0),
      requests: value(m, 'browser.request_count'),
      transfer_bytes: value(m, 'browser.transfer_bytes'),
      co2e_grams: value(m, 'browser.co2e_modelled'),
    };
  });
}

/** Lighthouse lab values per page and preset: the median run Lighthouse picked. */
function lighthouse(manifest) {
  const pages = new Map();
  for (const m of arr(manifest?.measurements)) {
    if (!m.name?.startsWith('lighthouse.')) {
      continue;
    }
    const id = m.parameters?.page_id ?? m.scenario_id ?? 'unknown';
    const preset = m.parameters?.preset ?? null;
    const key = `${id}\0${preset}`;
    if (!pages.has(key)) {
      pages.set(key, {
        page_id: id,
        page_path: m.parameters?.page_path ?? null,
        preset,
        runs: m.parameters?.valid_runs ?? null,
        metrics: {},
      });
    }
    pages.get(key).metrics[m.name.slice('lighthouse.'.length)] = { value: m.value, unit: m.unit };
  }
  return [...pages.values()];
}

/** One suite's finding comparison, or null when it was not compared at all. */
function findingComparison(c) {
  if (!c) {
    return null;
  }
  return {
    comparable: c.comparable === true,
    differences: arr(c.differences).map((d) => ({ field: d.field ?? null, previous: d.baseline ?? null, current: d.current ?? null })),
    new: arr(c.new),
    resolved: arr(c.resolved),
  };
}

function comparison(record, clean) {
  const c = record.comparison;
  if (!c) {
    return null;
  }
  return {
    previous_run_id: RUN_ID.test(c.previous_run_id ?? '') ? c.previous_run_id : null,
    previous_commit: c.previous_commit ?? null,
    suites: arr(c.suites),
    // null when the two runs' smoke results could not both be read.
    smoke: c.smoke ? { new_failures: arr(c.smoke.new_failures).map(clean), fixed: arr(c.smoke.fixed).map(clean) } : null,
    findings: {
      crawl: findingComparison(c.findings?.crawl),
      evidence: findingComparison(c.findings?.evidence),
    },
    metrics: arr(c.metrics),
    log: c.log ? {
      errors: c.log.errors ?? null,
      warnings: c.log.warnings ?? null,
      new_messages: arr(c.log.new_messages).map((e) => ({ ...e, message: clean(e.message) })),
    } : null,
    notes: arr(c.notes).map(clean),
  };
}

/**
 * The results model of one run.
 *
 * @param {object} record  the run record (run.json)
 * @param {string} root    repository root; record paths are relative to it
 */
export function runModel(record, root) {
  const clean = cleaner(record);
  const crawlManifest = record.suites?.crawl?.manifest ? readJson(path.join(root, record.suites.crawl.manifest)) : null;
  const evidenceManifest = record.suites?.evidence?.manifest ? readJson(path.join(root, record.suites.evidence.manifest)) : null;
  const c = comparison(record, clean);
  // Only a comparable comparison says which findings are new.
  const compared = (suite) => (c?.findings[suite]?.comparable ? c.findings[suite] : null);
  const findings = [
    ...groupFindings(crawlManifest, 'crawl', compared('crawl')),
    ...groupFindings(evidenceManifest, 'evidence', compared('evidence')),
  ];
  const commit = record.source?.commit ?? null;
  const log = record.site_log ?? null;
  const runDir = record.record ? path.dirname(record.record) : null;
  return {
    model_version: MODEL_VERSION,
    run_id: record.run_id,
    status: record.status,
    exit_code: record.exit_code ?? null,
    started_at: record.started_at ?? null,
    completed_at: record.completed_at ?? null,
    duration_ms: record.duration_ms ?? null,
    source: {
      id: record.source?.id ?? null,
      repository: record.source?.repository ?? null,
      requested_ref: record.source?.requested_ref ?? null,
      commit,
      commit_url: /^[0-9a-f]{40}$/.test(commit ?? '') && record.source?.repository?.includes('git.drupalcode.org/project/drupal') ? `${UPSTREAM_COMMIT_URL}${commit}` : null,
    },
    installation: record.installation ? {
      reused: record.installation.reused ?? null,
      ddev_project: record.installation.ddev_project ?? null,
      php_version: record.installation.php_version ?? null,
      database: record.installation.database ?? null,
      install_profile: record.installation.install_profile ?? null,
    } : null,
    options: record.options ?? null,
    upstream: record.updates ? {
      since: record.updates.since ?? null,
      commit_count: record.updates.commit_count ?? 0,
      commits: arr(record.updates.commits).map((u) => ({ commit: u?.commit ?? null, subject: u?.subject ?? null })),
      changed_areas: arr(record.updates.changed_areas),
    } : null,
    stages: arr(record.stages).map((s) => ({ name: s.name, status: s.status, duration_ms: s.duration_ms ?? null, detail: clean(s.detail) })),
    suites: {
      smoke: record.suites?.smoke ? { status: record.suites.smoke.status, counts: record.suites.smoke.counts ?? null } : null,
      evidence: record.suites?.evidence ? { status: record.suites.evidence.status, lighthouse: record.suites.evidence.lighthouse?.status ?? null } : null,
      crawl: record.suites?.crawl ? { status: record.suites.crawl.status, totals: record.suites.crawl.totals ?? null } : null,
    },
    pages: crawlPages(record, crawlManifest, findings, clean),
    findings,
    lighthouse: lighthouse(evidenceManifest),
    log: log ? {
      available: log.available ?? false,
      errors: log.errors ?? null,
      warnings: log.warnings ?? null,
      counts: log.counts ?? null,
      entries: arr(log.entries).map((e) => ({ severity: e.severity, type: e.type, message: clean(e.message), count: e.count ?? 1 })),
    } : null,
    comparison: c,
    notes: arr(record.notes).map(clean),
    details: {
      crawl_manifest: Boolean(crawlManifest),
      evidence_manifest: Boolean(evidenceManifest),
    },
    files: {
      record: record.record ?? null,
      summary: runDir ? path.join(runDir, 'summary.md') : null,
    },
  };
}

/** One line of the runs index. */
export function indexEntry(model) {
  const totals = model.suites.crawl?.totals ?? null;
  return {
    run_id: model.run_id,
    status: model.status,
    exit_code: model.exit_code,
    started_at: model.started_at,
    commit: model.source.commit,
    upstream_commits: model.upstream?.commit_count ?? null,
    smoke: model.suites.smoke?.counts ?? null,
    crawl: totals ? { scanned: totals.scanned, planned: totals.planned, violations: totals.violations, not_in_baseline: totals.new, resolved: totals.resolved } : null,
    lighthouse: model.suites.evidence?.lighthouse ?? null,
    log: model.log ? { errors: model.log.errors, warnings: model.log.warnings } : null,
    metric_changes: model.comparison?.metrics.length ?? null,
    previous_run_id: model.comparison?.previous_run_id ?? null,
  };
}
