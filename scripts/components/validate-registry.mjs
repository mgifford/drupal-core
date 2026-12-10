#!/usr/bin/env node
/** Validate the component registry, manifests, candidates and task references. */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const REGISTRY = path.join(ROOT, 'config/components/registry.yml');
const CANDIDATES = path.join(ROOT, 'config/components/date-picker/candidates.yml');
const INVENTORY = path.join(ROOT, 'config/accessibility/inventory.yml');
const PROCEDURES = path.join(ROOT, 'config/components/procedures.yml');
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
for (const file of [REGISTRY, CANDIDATES, INVENTORY, PROCEDURES]) check(fs.existsSync(file), `missing ${path.relative(ROOT, file)}`);
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
const registry = yaml.load(fs.readFileSync(REGISTRY, 'utf8'));
const candidates = yaml.load(fs.readFileSync(CANDIDATES, 'utf8'));
const inventory = yaml.load(fs.readFileSync(INVENTORY, 'utf8'));
const procedures = yaml.load(fs.readFileSync(PROCEDURES, 'utf8'));
const taskIds = new Set(inventory.tasks.map((task) => task.id));
const candidateIds = new Set((candidates.candidates || []).map((candidate) => candidate.id));
const procedureIds = new Set((procedures.procedures || []).map((procedure) => procedure.id));
const componentIds = new Set();
const implementationIds = new Set();
const idPattern = /^[a-z0-9][a-z0-9_.-]{1,120}$/;

check(registry.schema_version === 1, 'registry schema_version must be 1');
for (const component of registry.components || []) {
  check(idPattern.test(component.id), `invalid component id ${component.id}`);
  check(!componentIds.has(component.id), `duplicate component ${component.id}`);
  componentIds.add(component.id);
  for (const taskId of component.task_ids || []) check(taskIds.has(taskId), `${component.id}: unknown task ${taskId}`);
  for (const procedureId of component.procedures || []) check(procedureIds.has(procedureId), `${component.id}: unknown procedure ${procedureId}`);
  for (const implementationId of component.implementations || []) {
    check(idPattern.test(implementationId), `${component.id}: invalid implementation id ${implementationId}`);
    check(!implementationIds.has(implementationId), `duplicate implementation ${implementationId}`);
    implementationIds.add(implementationId);
    const manifestPath = path.join(ROOT, 'config/components/date-picker/manifests', `${implementationId}.yml`);
    check(fs.existsSync(manifestPath), `${implementationId}: missing manifest ${path.relative(ROOT, manifestPath)}`);
    if (fs.existsSync(manifestPath)) {
      const manifest = yaml.load(fs.readFileSync(manifestPath, 'utf8'));
      check(manifest.id === implementationId, `${implementationId}: manifest id mismatch`);
      check(manifest.component_id === component.id, `${implementationId}: component_id mismatch`);
      check(['complete_upstream_application', 'extracted_upstream_component', 'packaged_library', 'native_browser_control', 'locally_adapted', 'conceptual_demonstration'].includes(manifest.provenance?.kind), `${implementationId}: invalid provenance kind`);
      check(typeof manifest.provenance?.release === 'string' && manifest.provenance.release.length > 0, `${implementationId}: missing release`);
      check(typeof manifest.provenance?.license === 'string' && manifest.provenance.license.length > 0, `${implementationId}: missing license`);
      check(Array.isArray(manifest.supported_tasks) && manifest.supported_tasks.every((task) => taskIds.has(task)), `${implementationId}: unknown supported task`);
      for (const procedureId of manifest.procedures ?? []) check(procedureIds.has(procedureId), `${implementationId}: unknown procedure ${procedureId}`);
      for (const artifact of manifest.build?.artifacts ?? []) check(fs.existsSync(path.join(ROOT, artifact)), `${implementationId}: missing artifact ${artifact}`);
      for (const evidence of manifest.evidence ?? []) {
        check(fs.existsSync(path.join(ROOT, evidence.path)), `${implementationId}: missing evidence ${evidence.path}`);
      }
    }
  }
  for (const candidateId of component.candidates || []) check(candidateIds.has(candidateId), `${component.id}: unknown candidate ${candidateId}`);
}
for (const candidate of candidates.candidates || []) {
  check(idPattern.test(candidate.id), `invalid candidate id ${candidate.id}`);
  check(['BLOCKED_ENVIRONMENT', 'CANDIDATE_NOT_INSTALLED', 'CANDIDATE_READY'].includes(candidate.status), `${candidate.id}: invalid status`);
  check(typeof candidate.reason === 'string' && candidate.reason.length > 0, `${candidate.id}: missing reason`);
}
if (failures.length) { console.error(`Component registry validation failed:\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log(`Component registry valid: ${registry.components.length} component(s), ${implementationIds.size} pinned implementation(s), ${candidateIds.size} candidate(s), ${procedureIds.size} procedure(s).`);
