#!/usr/bin/env node
/**
 * Generate accessibility task coverage from the inventory and explicit
 * bindings. Coverage is not conformance: fixture runs are counted separately
 * from Drupal-site and manual/AT evidence.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const inventory = yaml.load(fs.readFileSync(path.join(ROOT, 'config/accessibility/inventory.yml'), 'utf8'));
const components = yaml.load(fs.readFileSync(path.join(ROOT, 'config/accessibility/components.yml'), 'utf8'));
const bindings = yaml.load(fs.readFileSync(path.join(ROOT, 'config/accessibility/task-bindings.yml'), 'utf8'));
const targetById = new Map(inventory.assessment_targets.map((target) => [target.id, target]));
const bindingByTask = new Map();
for (const binding of bindings.bindings) {
  if (!bindingByTask.has(binding.task_id)) bindingByTask.set(binding.task_id, []);
  bindingByTask.get(binding.task_id).push(binding);
}
const statuses = ['VERIFIED', 'VERIFIED_FIXTURE', 'IMPLEMENTED_UNVERIFIED', 'NOT_RUN', 'SKIPPED', 'INCONCLUSIVE', 'FAIL'];
const tasks = inventory.tasks.map((task) => {
  const taskBindings = bindingByTask.get(task.id) ?? [];
  const verifiedDrupal = taskBindings.some((binding) => binding.status === 'VERIFIED' && binding.target_id === 'drupal-core-site');
  const verifiedFixture = taskBindings.some((binding) => binding.status === 'VERIFIED_FIXTURE');
  const verifiedManual = taskBindings.some((binding) => binding.status === 'VERIFIED' && binding.method.includes('manual'));
  return {
    id: task.id,
    title: task.title,
    story_ids: task.story_ids,
    components: task.components,
    references: task.references,
    states: task.states.map((state) => state.id),
    observed_states: [...new Set(taskBindings.flatMap((binding) => binding.states ?? []))],
    missing_states: task.states.map((state) => state.id).filter((state) => !taskBindings.some((binding) => (binding.states ?? []).includes(state))),
    bindings: taskBindings.map((binding) => ({
      target_id: binding.target_id,
      target_kind: targetById.get(binding.target_id)?.kind ?? 'unknown',
      runner: binding.runner,
      method: binding.method,
      status: binding.status,
      spec: binding.spec ?? null,
      test_title: binding.test_title ?? null,
      states: binding.states ?? [],
      browser: binding.browser ?? null,
      assistive_technology: binding.assistive_technology ?? [],
      display_profiles: binding.display_profiles ?? [],
      notes: binding.notes,
    })),
    verified_drupal: verifiedDrupal,
    verified_fixture: verifiedFixture,
    verified_manual: verifiedManual,
  };
});
const componentCoverage = components.components.map((component) => {
  const linked = tasks.filter((task) => task.components.includes(component.id));
  return {
    id: component.id,
    name: component.name,
    task_ids: linked.map((task) => task.id),
    verified_drupal_tasks: linked.filter((task) => task.verified_drupal).map((task) => task.id),
    verified_fixture_tasks: linked.filter((task) => task.verified_fixture).map((task) => task.id),
    notes: component.notes ?? '',
  };
});
const storyRows = new Map();
for (const task of tasks) {
  for (const story of task.story_ids) {
    if (!storyRows.has(story)) storyRows.set(story, []);
    storyRows.get(story).push(task);
  }
}
const statusCounts = Object.fromEntries(statuses.map((status) => [status, tasks.filter((task) => task.bindings.some((binding) => binding.status === status)).length]));
const tally = (items) => Object.fromEntries([...new Set(items)].sort().map((item) => [item, items.filter((value) => value === item).length]));
const methodCounts = tally(tasks.flatMap((task) => task.bindings.map((binding) => binding.method)));
const browserCounts = tally(tasks.flatMap((task) => task.bindings.map((binding) => binding.browser).filter(Boolean)));
const atCounts = tally(tasks.flatMap((task) => task.bindings.flatMap((binding) => binding.assistive_technology)));
const displayCounts = tally(tasks.flatMap((task) => task.bindings.flatMap((binding) => binding.display_profiles)));
const statesTotal = tasks.reduce((sum, task) => sum + task.states.length, 0);
const statesObserved = tasks.reduce((sum, task) => sum + task.observed_states.length, 0);
const standards = { wcag: tally(tasks.flatMap((task) => task.references?.wcag ?? [])), atag: tally(tasks.flatMap((task) => task.references?.atag ?? [])) };
const report = {
  generated_at: new Date().toISOString(),
  inventory_updated: inventory.updated,
  disclaimer: 'Coverage is not accessibility conformance. Fixture runs do not establish Drupal behaviour. A task with a fixture binding and no Drupal/manual binding is a Drupal gap.',
  tasks_total: tasks.length,
  tasks_with_verified_drupal_binding: tasks.filter((task) => task.verified_drupal).length,
  tasks_with_verified_fixture_binding: tasks.filter((task) => task.verified_fixture).length,
  tasks_with_verified_manual_binding: tasks.filter((task) => task.verified_manual).length,
  status_counts: statusCounts,
  components_total: componentCoverage.length,
  components_with_task: componentCoverage.filter((component) => component.task_ids.length > 0).length,
  stories_linked: storyRows.size,
  states_total: statesTotal,
  states_observed: statesObserved,
  method_counts: methodCounts,
  browser_counts: browserCounts,
  assistive_technology_counts: atCounts,
  display_profile_counts: displayCounts,
  standards,
  tasks,
  components: componentCoverage,
  gaps: tasks.filter((task) => !task.verified_drupal).map((task) => ({
    task_id: task.id,
    reason: task.verified_fixture ? 'Fixture verified only; Drupal target not run.' : 'No verified Drupal binding.',
  })),
  unbound_components: componentCoverage.filter((component) => component.task_ids.length === 0).map((component) => component.id),
};
fs.writeFileSync(path.join(ROOT, 'reports/accessibility-coverage.json'), JSON.stringify(report, null, 2) + '\n');

const lines = [
  '# Accessibility task coverage',
  '',
  '<!-- GENERATED FILE. Run `npm run a11y:coverage`. Do not edit by hand. -->',
  '',
  `Generated: ${report.generated_at}`,
  `Inventory updated: ${report.inventory_updated}`,
  '',
  '> **Coverage is not conformance.** A fixture run does not establish Drupal behaviour. A task with a fixture binding and no Drupal/manual binding is a Drupal gap. An axe checkpoint is not a WCAG pass.',
  '',
  '## Summary',
  '',
  `- Task definitions: **${report.tasks_total}**`,
  `- Verified with a Drupal target: **${report.tasks_with_verified_drupal_binding}**`,
  `- Verified on a static fixture only: **${report.tasks_with_verified_fixture_binding}**`,
  `- Verified manual/AT binding: **${report.tasks_with_verified_manual_binding}**`,
  `- Components in inventory: **${report.components_total}**; with at least one linked task: **${report.components_with_task}**`,
  `- Existing user-story IDs linked: **${report.stories_linked}**`,
  `- Task states: **${report.states_total}** defined; **${report.states_observed}** explicitly observed by at least one binding`,
  '',
  '## Method, browser, display and AT coverage',
  '',
  `- Methods: ${Object.entries(methodCounts).map(([key, value]) => `${key} (${value})`).join(', ') || 'none'}`,
  `- Browsers: ${Object.entries(browserCounts).map(([key, value]) => `${key} (${value})`).join(', ') || 'none'}`,
  `- Assistive technology recorded: ${Object.entries(atCounts).map(([key, value]) => `${key} (${value})`).join(', ') || 'none'}`,
  `- Display profiles: ${Object.entries(displayCounts).map(([key, value]) => `${key} (${value})`).join(', ') || 'none'}`,
  '',
  'AT counts are bindings that name an AT session. They are not proof that a session occurred; the binding notes/evidence must be reviewed. No manual AT session exists in this report.',
  '',
  '## Status counts',
  '',
  '| Status | Tasks with at least one binding |',
  '| --- | ---: |',
  ...statuses.map((status) => `| ${status} | ${statusCounts[status]} |`),
  '',
  '## Tasks',
  '',
  '| Task | Stories | Components | States observed | Fixture | Drupal | Manual | Bindings |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...tasks.map((task) => `| \`${task.id}\` | ${task.story_ids.join(', ')} | ${task.components.join(', ')} | ${task.observed_states.length}/${task.states.length} | ${task.verified_fixture ? 'yes' : '—'} | ${task.verified_drupal ? 'yes' : '—'} | ${task.verified_manual ? 'yes' : '—'} | ${task.bindings.map((binding) => `${binding.target_id}:${binding.status}`).join('<br>') || 'none'} |`),
  '',
  '## Components',
  '',
  '| Component | Linked tasks | Fixture-verified tasks | Drupal-verified tasks |',
  '| --- | --- | --- | --- |',
  ...componentCoverage.map((component) => `| ${component.name} (\`${component.id}\`) | ${component.task_ids.join(', ') || '—'} | ${component.verified_fixture_tasks.join(', ') || '—'} | ${component.verified_drupal_tasks.join(', ') || '—'} |`),
  '',
  '## State gaps',
  '',
  ...tasks.flatMap((task) => task.missing_states.map((state) => `- \`${task.id}\`.\`${state}\` not observed by any binding`)),
  '',
  '## Standards references (task definitions)',
  '',
  `- WCAG candidates: ${Object.entries(standards.wcag).map(([key, value]) => `${key} (${value})`).join(', ') || 'none'}`,
  `- ATAG candidates: ${Object.entries(standards.atag).map(([key, value]) => `${key} (${value})`).join(', ') || 'none'}`,
  '',
  'These are candidate mappings from task intent, not conformance results.',
  '',
  '## Gaps',
  '',
  ...report.gaps.map((gap) => `- \`${gap.task_id}\`: ${gap.reason}`),
  '',
  '## Unbound components',
  '',
  report.unbound_components.length ? report.unbound_components.map((id) => `- \`${id}\``).join('\n') : 'None.',
  '',
  '## Exclusions and limitations',
  '',
  '- Native browser picker UIs and mobile OS pickers are not observable through this harness.',
  '- No manual assistive-technology session is recorded in this report.',
  '- DDEV/Docker was unavailable in the 2026-12-05 run, so no Drupal task was executed.',
  '- The old `USER-STORY-COVERAGE-MATRIX.md` is historical; its 18 automated stories pointed at a deleted suite.',
  '',
];
fs.writeFileSync(path.join(ROOT, 'docs/testing/ACCESSIBILITY-COVERAGE.md'), lines.join('\n'));
console.log(`Wrote reports/accessibility-coverage.json and docs/testing/ACCESSIBILITY-COVERAGE.md`);
console.log(`Tasks: ${report.tasks_total}; Drupal-verified: ${report.tasks_with_verified_drupal_binding}; fixture-verified: ${report.tasks_with_verified_fixture_binding}; manual: ${report.tasks_with_verified_manual_binding}`);
