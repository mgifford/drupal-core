#!/usr/bin/env node
/** Generate the public date-picker comparison page and registry JSON. */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const REGISTRY = path.join(ROOT, 'config/components/registry.yml');
const CANDIDATES = path.join(ROOT, 'config/components/date-picker/candidates.yml');
const OUT = path.join(ROOT, 'reports/components/date-picker');
const registry = yaml.load(fs.readFileSync(REGISTRY, 'utf8'));
const candidates = yaml.load(fs.readFileSync(CANDIDATES, 'utf8'));
const component = registry.components.find((item) => item.id === 'date_time_inputs');
const manifests = component.implementations.map((id) => yaml.load(fs.readFileSync(path.join(ROOT, 'config/components/date-picker/manifests', `${id}.yml`), 'utf8')));
const upstream = fs.existsSync(path.join(OUT, 'upstream-candidates.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'upstream-candidates.json'), 'utf8')) : null;
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const interactive = (id) => id === 'govuk-date-input' ? 'implementations/govuk.html' : id === 'duet-date-picker' ? 'implementations/duet.html' : id === 'uswds-date-picker' ? 'implementations/uswds.html' : '../../experiments/date-picker-lab/';
const evidenceLink = (manifest) => manifest.evidence?.[0]?.path ? `../../../${manifest.evidence[0].path}` : null;
const fidelityLabel = (kind) => ({ complete_upstream_application: 'Complete upstream application', extracted_upstream_component: 'Extracted upstream component', packaged_library: 'Packaged library', native_browser_control: 'Native browser control', locally_adapted: 'Locally adapted implementation', conceptual_demonstration: 'Conceptual demonstration' }[kind] || kind);
const license = (manifest) => escape(manifest.provenance.license);
const version = (manifest) => `${escape(manifest.provenance.release)}${manifest.provenance.commit ? `<br><code>${escape(manifest.provenance.commit.slice(0, 12))}</code>` : ''}`;
const source = (manifest) => manifest.provenance.repository ? `<a href="${escape(manifest.provenance.repository)}">Upstream</a>` : '—';
const change = (id) => upstream?.results?.find((item) => item.implementation_id === id);

const cards = manifests.map((manifest) => {
  const ev = evidenceLink(manifest);
  const update = change(manifest.id);
  return `<article class="impl-card" id="${escape(manifest.id)}">
    <h2>${escape(manifest.title)}</h2>
    <p class="meta"><strong>${escape(fidelityLabel(manifest.provenance.kind))}</strong> · ${escape(manifest.provenance.project)} · ${version(manifest)} · ${license(manifest)}</p>
    <p><a class="button" href="${escape(interactive(manifest.id))}">Open ${escape(manifest.title)} implementation</a> ${source(manifest)}${ev ? ` · <a href="${escape(ev)}">Evidence</a>` : ''}</p>
    <p><strong>Task:</strong> ${manifest.supported_tasks.map((task) => `<code>${escape(task)}</code>`).join(', ')}</p>
    <ul>${manifest.limitations.map((limit) => `<li>${escape(limit)}</li>`).join('')}</ul>
    <p class="status"><strong>Evidence:</strong> ${manifest.evidence?.length ? `${escape(manifest.evidence[0].status)} — ${escape(manifest.evidence[0].note)}` : 'NOT_RUN'}</p>
    ${update ? `<p class="status"><strong>Upstream check:</strong> ${escape(update.status)}${update.latest ? ` (${escape(update.current)} → ${escape(update.latest)})` : ''}</p>` : ''}
  </article>`;
}).join('\n');

const candidateRows = candidates.candidates.map((candidate) => `<tr><th scope="row">${escape(candidate.title)}<br><span class="meta">${escape(candidate.id)}</span></th><td>${escape(candidate.status)}</td><td>${escape(candidate.reason)}</td><td><a href="${escape(candidate.source)}">Source</a>${candidate.issue ? `<br><a href="${escape(candidate.issue)}">Issue</a>` : ''}</td></tr>`).join('\n');
const comparisonRows = manifests.map((manifest) => `<tr><th scope="row"><a href="#${escape(manifest.id)}">${escape(manifest.title)}</a></th><td>${escape(fidelityLabel(manifest.provenance.kind))}</td><td>${version(manifest)}</td><td>${license(manifest)}</td><td>${manifest.evidence?.[0]?.status ? escape(manifest.evidence[0].status) : 'NOT_RUN'}</td><td><a href="${escape(interactive(manifest.id))}">Open ${escape(manifest.title)}</a></td></tr>`).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Date and datetime component laboratory | Drupal Quality Observatory</title>
  <meta name="description" content="A pinned, cross-project comparison of date and datetime implementations, with shared tasks, procedures and evidence. Not a conformance claim.">
  <style>
    :root { color-scheme: light dark; --page:#eef2f8; --card:#fff; --text:#202633; --muted:#566276; --border:#bcc7d7; --link:#003ecc; --focus:#1d7a4f; }
    @media (prefers-color-scheme: dark) { :root { --page:#101722; --card:#1a2331; --text:#e8edf5; --muted:#bcc8d8; --border:#3b4b63; --link:#8cb8ff; --focus:#68e0a1; } }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--page); color:var(--text); font:16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
    .skip-link { position:fixed; inset-block-start:.5rem; inset-inline-start:.5rem; z-index:10; padding:.75rem 1rem; background:#000; color:#fff; transform:translateY(-200%); }
    .skip-link:focus { transform:translateY(0); }
    main { max-inline-size: 78rem; margin-inline:auto; padding:2rem 1rem 4rem; }
    a { color:var(--link); }
    :focus-visible { outline:3px solid var(--focus); outline-offset:3px; }
    h1 { margin-block:0 .5rem; font-size:clamp(1.8rem,4vw,2.5rem); }
    h2 { margin-block-start:0; }
    .lede { max-inline-size:52rem; color:var(--muted); }
    .notice { margin-block:1.5rem; padding:1rem; border-inline-start:4px solid var(--link); background:var(--card); }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(20rem,1fr)); gap:1rem; margin-block:1.5rem; }
    .impl-card { padding:1.25rem; border:1px solid var(--border); background:var(--card); }
    .meta,.status { color:var(--muted); font-size:.9rem; }
    .button { display:inline-block; padding:.55rem .8rem; border:1px solid var(--link); font-weight:700; text-decoration:none; }
    .table-wrap { overflow-x:auto; margin-block:1rem; }
    table { inline-size:100%; border-collapse:collapse; background:var(--card); }
    caption { text-align:start; font-weight:700; padding-block-end:.5rem; }
    th,td { padding:.55rem; border:1px solid var(--border); text-align:start; vertical-align:top; }
    thead th { background:color-mix(in srgb, var(--card) 80%, var(--page)); }
    code { overflow-wrap:anywhere; }
    .procedures { padding:1rem; border:1px solid var(--border); background:var(--card); }
    @media (forced-colors:active) { .impl-card,.notice,.procedures,th,td,.button { border:1px solid CanvasText; } }
  </style>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <main id="main" tabindex="-1">
    <h1>Date and datetime component laboratory</h1>
    <p class="lede">A living, pinned comparison of date and datetime implementations, directly informed by Wagtail’s comparative date-picker research (#12487/#8056). It uses shared tasks and procedures from the accessibility inventory, keeps actual upstream artifacts separate from local adaptations, and preserves evidence per version.</p>
    <p class="notice"><strong>This is not a conformance claim or a recommendation.</strong> Browser automation cannot establish native-picker or assistive-technology compatibility. Fixture/upstream-component results are labelled separately. Drupal/Wagtail environments are blocked until pinned sites are available.</p>

    <h2>Implementations in this round</h2>
    <div class="grid">${cards}</div>

    <h2>Pinned comparison</h2>
    <div class="table-wrap">
      <table>
        <caption>Date-picker implementations, provenance and evidence status</caption>
        <thead><tr><th scope="col">Implementation</th><th scope="col">Fidelity</th><th scope="col">Release/commit</th><th scope="col">License</th><th scope="col">Evidence</th><th scope="col">Interactive</th></tr></thead>
        <tbody>${comparisonRows}</tbody>
      </table>
    </div>

    <h2>Shared tasks and procedures</h2>
    <div class="procedures">
      <p>Task: <code>${escape(component.task_ids.join(', '))}</code>. Procedures: ${component.procedures.map((item) => `<code>${escape(item)}</code>`).join(', ')}.</p>
      <p><a href="../../../docs/testing/DATE-PICKER-LAB.md">Date-picker procedures</a> · <a href="../../../docs/testing/ACCESSIBILITY-MANUAL-TESTING.md">Manual/AT procedure</a> · <a href="../../../docs/testing/ACCESSIBILITY-TASK-INVENTORY.md">Task inventory</a> · <a href="../../../config/components/procedures.yml">Procedure definitions</a> · <a href="registry.json">Machine-readable registry</a> · <a href="coverage.json">Component coverage JSON</a></p>
      <p>Contribute evidence without installing the Observatory: use the manual evidence template and include target revision, browser/AT versions, task/state IDs, steps, observed behavior and a recording/screenshot. A submission is not verification until reviewed.</p>
    </div>

    <h2>Candidates and blocked environments</h2>
    <div class="table-wrap">
      <table>
        <caption>Implementations not yet evaluated</caption>
        <thead><tr><th scope="col">Candidate</th><th scope="col">Status</th><th scope="col">Reason</th><th scope="col">Source</th></tr></thead>
        <tbody>${candidateRows}</tbody>
      </table>
    </div>

    <h2>What to compare</h2>
    <p>Use the shared tasks for keyboard entry, error recovery, dialog/calendar navigation, focus return, constraints, locale, timezone/DST, forced colors, zoom/reflow and mobile. Record actual AT observations separately from browser automation. Do not infer compatibility from a clean axe result.</p>
    <p><a href="../../experiments/date-picker-lab/">Open the locally adapted laboratory</a> · <a href="../../experiments/">All experiments</a> · <a href="../../../docs/testing/WAGTAIL-LESSONS.md">Wagtail lessons</a> · <a href="../../../docs/testing/COMPONENT-ROADMAP.md">Component roadmap</a></p>
  </main>
</body>
</html>`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, 'registry.json'), JSON.stringify({ registry, component, manifests, candidates: candidates.candidates, upstream_check: upstream }, null, 2) + '\n');
const coverage = {
  generated_at: new Date().toISOString(),
  component_id: component.id,
  disclaimer: 'Component evidence is not conformance. Browser automation is not AT evidence. Blocked/candidate implementations are not coverage.',
  implementations: manifests.map((manifest) => ({ id: manifest.id, fidelity: manifest.provenance.kind, release: manifest.provenance.release, license: manifest.provenance.license, evidence_status: manifest.evidence?.[0]?.status ?? 'NOT_RUN', tasks: manifest.supported_tasks, procedures: manifest.procedures, browser: manifest.id === 'govuk-date-input' || manifest.id === 'duet-date-picker' ? 'chromium' : 'chromium', assistive_technology: [] })),
  candidates: candidates.candidates.map((candidate) => ({ id: candidate.id, status: candidate.status, reason: candidate.reason })),
  procedures: component.procedures,
};
fs.writeFileSync(path.join(OUT, 'coverage.json'), JSON.stringify(coverage, null, 2) + '\n');
console.log(`Wrote ${path.relative(ROOT, path.join(OUT, 'index.html'))} and registry.json`);
