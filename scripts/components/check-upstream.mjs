#!/usr/bin/env node
/**
 * Detect newer npm releases for pinned component implementations.
 *
 * This never replaces a tested version. It writes candidates for review; a
 * human must update the manifest, rerun adapters and preserve prior evidence.
 * Use --fail-on-candidate to make a scheduled job exit non-zero, and
 * --offline to skip network access.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const REGISTRY = path.join(ROOT, 'config/components/registry.yml');
const offline = process.argv.includes('--offline');
const OUT = path.join(ROOT, 'reports/components/date-picker', offline ? 'upstream-candidates.offline.json' : 'upstream-candidates.json');
const failOnCandidate = process.argv.includes('--fail-on-candidate');
const registry = yaml.load(fs.readFileSync(REGISTRY, 'utf8'));
const results = [];

function compareVersions(a, b) {
  const pa = String(a).replace(/^v/, '').split(/[.+-]/).map((value) => Number.parseInt(value, 10) || 0);
  const pb = String(b).replace(/^v/, '').split(/[.+-]/).map((value) => Number.parseInt(value, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) < (pb[i] || 0) ? -1 : 1;
  }
  return 0;
}

for (const component of registry.components) {
  for (const implementationId of component.implementations) {
    const file = path.join(ROOT, 'config/components/date-picker/manifests', `${implementationId}.yml`);
    if (!fs.existsSync(file)) continue;
    const manifest = yaml.load(fs.readFileSync(file, 'utf8'));
    const packageName = manifest.provenance?.package;
    if (!packageName) {
      results.push({ implementation_id: implementationId, package: null, current: manifest.provenance?.release ?? null, latest: null, status: 'NO_PACKAGE', candidate: false, checked_at: new Date().toISOString() });
      continue;
    }
    if (offline) {
      results.push({ implementation_id: implementationId, package: packageName, current: manifest.provenance.release, latest: null, status: 'OFFLINE', candidate: false, checked_at: new Date().toISOString() });
      continue;
    }
    try {
      const response = await fetch(`https://registry.npmjs.org/${packageName.replace('/', '%2F')}/latest`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const latest = await response.json();
      const current = manifest.provenance.release;
      const candidate = compareVersions(current, latest.version) < 0;
      results.push({ implementation_id: implementationId, package: packageName, current, latest: latest.version, status: candidate ? 'CANDIDATE_AVAILABLE' : 'CURRENT', candidate, checked_at: new Date().toISOString(), note: candidate ? 'Review, update manifest, rerun adapters and preserve old evidence. Do not auto-replace.' : 'No newer release detected.' });
    }
    catch (error) {
      results.push({ implementation_id: implementationId, package: packageName, current: manifest.provenance.release, latest: null, status: 'CHECK_FAILED', candidate: false, checked_at: new Date().toISOString(), error: error instanceof Error ? error.message : String(error) });
    }
  }
}
const report = { generated_at: new Date().toISOString(), registry_updated: registry.updated, policy: 'Candidates are not installed automatically. Update the manifest, rerun applicable regression tests and preserve prior evidence.', results };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(report, null, 2) + '\n');
for (const result of results) console.log(`${result.implementation_id}: ${result.status}${result.latest ? ` (${result.current} → ${result.latest})` : ''}`);
if (failOnCandidate && results.some((result) => result.candidate)) process.exit(2);
