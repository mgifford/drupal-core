#!/usr/bin/env node
/**
 * Validate the accessibility inventory and task bindings without a schema
 * runtime dependency. The JSON Schemas remain the interchange definition; this
 * script enforces the cross-file references and repository facts that JSON
 * Schema cannot.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const INVENTORY = path.join(ROOT, 'config/accessibility/inventory.yml');
const COMPONENTS = path.join(ROOT, 'config/accessibility/components.yml');
const BINDINGS = path.join(ROOT, 'config/accessibility/task-bindings.yml');
const STORIES = path.join(ROOT, 'USER-STORIES.md');
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

for (const file of [INVENTORY, COMPONENTS, BINDINGS, STORIES]) {
  check(fs.existsSync(file), `missing ${path.relative(ROOT, file)}`);
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

const inventory = yaml.load(fs.readFileSync(INVENTORY, 'utf8'));
const componentDoc = yaml.load(fs.readFileSync(COMPONENTS, 'utf8'));
const bindingDoc = yaml.load(fs.readFileSync(BINDINGS, 'utf8'));
const stories = fs.readFileSync(STORIES, 'utf8');
const componentIds = new Set((componentDoc.components || []).map((item) => item.id));
const taskIds = new Set();
const taskStates = new Map((inventory.tasks || []).map((task) => [task.id, new Set((task.states || []).map((state) => state.id))]));
const targetIds = new Set((inventory.assessment_targets || []).map((item) => item.id));
const idPattern = /^[a-z0-9][a-z0-9_.-]{1,120}$/;

check(inventory.schema_version === 1, 'inventory schema_version must be 1');
check(componentDoc.schema_version === 1, 'components schema_version must be 1');
check(bindingDoc.schema_version === 1, 'bindings schema_version must be 1');
check(Array.isArray(inventory.tasks) && inventory.tasks.length > 0, 'inventory has no tasks');
check(Array.isArray(componentDoc.components) && componentDoc.components.length > 0, 'component inventory is empty');
check(Array.isArray(bindingDoc.bindings) && bindingDoc.bindings.length > 0, 'bindings are empty');

for (const task of inventory.tasks || []) {
  check(idPattern.test(task.id), `invalid task id: ${task.id}`);
  check(!taskIds.has(task.id), `duplicate task id: ${task.id}`);
  taskIds.add(task.id);
  check(typeof task.title === 'string' && task.title.length > 0, `${task.id}: missing title`);
  check(typeof task.intent === 'string' && task.intent.length > 0, `${task.id}: missing intent`);
  check(Array.isArray(task.story_ids) && task.story_ids.length > 0, `${task.id}: no story IDs`);
  for (const story of task.story_ids || []) {
    check(new RegExp(`^####\\s+${story.replace('.', '\\.')}\\b`, 'm').test(stories), `${task.id}: story ${story} not found in USER-STORIES.md`);
  }
  for (const component of task.components || []) {
    check(componentIds.has(component), `${task.id}: unknown component ${component}`);
  }
  check(Array.isArray(task.states) && task.states.length > 0, `${task.id}: no states`);
  const stateIds = new Set();
  for (const state of task.states || []) {
    check(idPattern.test(state.id), `${task.id}: invalid state id ${state.id}`);
    check(!stateIds.has(state.id), `${task.id}: duplicate state ${state.id}`);
    stateIds.add(state.id);
    check(typeof state.description === 'string' && state.description.length > 0, `${task.id}.${state.id}: no description`);
  }
  check(Array.isArray(task.expected_outcomes) && task.expected_outcomes.length > 0, `${task.id}: no expected outcomes`);
  check(task.references && Array.isArray(task.references.wcag) && Array.isArray(task.references.atag), `${task.id}: missing references`);
}

for (const component of componentDoc.components || []) {
  for (const taskId of component.representative_tasks ?? []) {
    check(taskIds.has(taskId), `${component.id}: representative task ${taskId} is not defined`);
  }
}

for (const binding of bindingDoc.bindings || []) {
  check(taskIds.has(binding.task_id), `${binding.task_id}: binding for unknown task`);
  check(targetIds.has(binding.target_id), `${binding.target_id}: binding for unknown target`);
  for (const state of binding.states ?? []) {
    check(taskStates.get(binding.task_id)?.has(state), `${binding.task_id}: binding records unknown state ${state}`);
  }
  check(['VERIFIED', 'VERIFIED_FIXTURE', 'IMPLEMENTED_UNVERIFIED', 'NOT_RUN', 'SKIPPED', 'INCONCLUSIVE', 'FAIL'].includes(binding.status), `${binding.task_id}: invalid status ${binding.status}`);
  if (binding.spec) {
    check(fs.existsSync(path.join(ROOT, binding.spec)), `${binding.task_id}: missing spec ${binding.spec}`);
    if (binding.test_title) {
      const source = fs.readFileSync(path.join(ROOT, binding.spec), 'utf8');
      check(source.includes(binding.test_title), `${binding.task_id}: test title not found in ${binding.spec}`);
    }
  }
  if (binding.status === 'PENDING') {
    failures.push(`${binding.task_id}: PENDING must be replaced with an observed status before reporting`);
  }
}

if (failures.length) {
  console.error(`Accessibility inventory validation failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Inventory valid: ${inventory.tasks.length} tasks, ${componentDoc.components.length} components, ${bindingDoc.bindings.length} bindings.`);
console.log('This checks definitions and references, not accessibility conformance or execution.');
