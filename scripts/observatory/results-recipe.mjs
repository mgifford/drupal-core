#!/usr/bin/env node
/**
 * Writes the configuration of the observatory_results recipe
 * (recipes/observatory_results/config/) from the definitions below: the
 * Observatory run, page and finding content types, their fields and
 * displays, the axe rule vocabulary, three Views and their blocks.
 *
 *   node scripts/observatory/results-recipe.mjs [<output folder>]
 *
 * With an output folder it writes there instead; the unit tests use that to
 * check that the committed files are up to date.
 *
 * The field names here are the ones scripts/observatory/import-results.php
 * fills. Change them here, run this, and commit the regenerated files.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'recipes', 'observatory_results', 'config');
const THEME = 'default_admin';

const RUN = 'observatory_run';
const PAGE = 'observatory_page';
const FINDING = 'observatory_finding';

const list = (...values) => values.map((v) => (Array.isArray(v) ? { value: v[0], label: v[1] } : { value: v, label: v }));

/**
 * Every field: storage type and settings, and per bundle its label, weight
 * on the full display and formatter. A unit becomes the number's suffix.
 */
const FIELDS = [
  ['field_obs_run_id', 'string', { max_length: 64 }, { [RUN]: ['Run id', 90] }],
  ['field_obs_status', 'string', { max_length: 64 }, { [RUN]: ['Status', 0] }],
  ['field_obs_started', 'datetime', {}, { [RUN]: ['Started', 1] }],
  ['field_obs_commit_url', 'link', {}, { [RUN]: ['Drupal commit', 2] }],
  ['field_obs_commit', 'string', { max_length: 64 }, { [RUN]: ['Commit', 91] }],
  ['field_obs_duration', 'integer', { unit: ' s' }, { [RUN]: ['Duration', 3] }],
  ['field_obs_previous_run', 'entity_reference', { target: 'node', bundles: [RUN] }, { [RUN]: ['Previous run', 4] }],
  ['field_obs_summary', 'text_long', {}, { [RUN]: ['Summary', 5] }],
  ['field_obs_pages_scanned', 'integer', {}, { [RUN]: ['Pages scanned', 10] }],
  ['field_obs_violations', 'integer', {}, { [RUN]: ['Axe violations', 11], [PAGE]: ['Axe violations', 3] }],
  ['field_obs_not_in_baseline', 'integer', {}, { [RUN]: ['Violations not in the baseline', 12], [PAGE]: ['Violations not in the baseline', 4] }],
  ['field_obs_smoke_passed', 'integer', {}, { [RUN]: ['Smoke tests passed', 13] }],
  ['field_obs_smoke_failed', 'integer', {}, { [RUN]: ['Smoke tests failed', 14] }],
  ['field_obs_lighthouse', 'string', { max_length: 64 }, { [RUN]: ['Lighthouse', 15] }],
  ['field_obs_log_errors', 'integer', {}, { [RUN]: ['Drupal log errors', 16] }],
  ['field_obs_log_warnings', 'integer', {}, { [RUN]: ['Drupal log warnings', 17] }],
  ['field_obs_metric_changes', 'integer', {}, { [RUN]: ['Metric changes', 18] }],
  ['field_obs_upstream_commits', 'integer', {}, { [RUN]: ['Upstream commits since the previous scan', 19] }],
  ['field_obs_exit_code', 'integer', {}, { [RUN]: ['Exit code', 20] }],
  ['field_obs_run', 'entity_reference', { target: 'node', bundles: [RUN] }, { [PAGE]: ['Run', 0], [FINDING]: ['Run', 0] }],
  ['field_obs_path', 'string', { max_length: 255 }, { [PAGE]: ['Path', 1], [FINDING]: ['Path', 2] }],
  ['field_obs_scan_status', 'string', { max_length: 64 }, { [PAGE]: ['Scan', 2] }],
  ['field_obs_http_status', 'integer', {}, { [PAGE]: ['HTTP status', 5] }],
  ['field_obs_needs_review', 'integer', { unit: ' elements' }, { [PAGE]: ['Needs review', 6] }],
  ['field_obs_requests', 'integer', {}, { [PAGE]: ['Requests', 7] }],
  ['field_obs_transfer_bytes', 'integer', { unit: ' bytes' }, { [PAGE]: ['Transferred', 8] }],
  ['field_obs_co2e', 'float', { unit: ' g', scale: 3 }, { [PAGE]: ['CO2e (modelled)', 9] }],
  ['field_obs_lh_fcp', 'integer', { unit: ' ms' }, { [PAGE]: ['Lighthouse first contentful paint', 10] }],
  ['field_obs_lh_lcp', 'integer', { unit: ' ms' }, { [PAGE]: ['Lighthouse largest contentful paint', 11] }],
  ['field_obs_lh_tbt', 'integer', { unit: ' ms' }, { [PAGE]: ['Lighthouse total blocking time', 12] }],
  ['field_obs_lh_speed_index', 'integer', { unit: ' ms' }, { [PAGE]: ['Lighthouse speed index', 13] }],
  ['field_obs_lh_cls', 'float', { scale: 3 }, { [PAGE]: ['Lighthouse cumulative layout shift', 14] }],
  ['field_obs_page', 'entity_reference', { target: 'node', bundles: [PAGE] }, { [FINDING]: ['Page', 1] }],
  ['field_obs_rule', 'entity_reference', { target: 'taxonomy_term', bundles: ['observatory_axe_rule'] }, { [FINDING]: ['Axe rule', 3] }],
  ['field_obs_result', 'list_string', { values: list(['violation', 'Violation'], ['needs-review', 'Needs review']) }, { [FINDING]: ['Result', 4] }],
  ['field_obs_impact', 'list_string', { values: list(['critical', 'Critical'], ['serious', 'Serious'], ['moderate', 'Moderate'], ['minor', 'Minor']) }, { [FINDING]: ['Impact', 5] }],
  ['field_obs_wcag', 'string', { max_length: 32, cardinality: -1 }, { [FINDING]: ['WCAG success criteria', 6] }],
  ['field_obs_elements', 'integer', {}, { [FINDING]: ['Elements', 7] }],
  ['field_obs_new', 'list_string', { values: list(['yes', 'Yes'], ['no', 'No'], ['not compared', 'Not compared']) }, { [FINDING]: ['New since the previous run', 8] }],
  ['field_obs_suite', 'list_string', { values: list(['crawl', 'Axe crawl'], ['evidence', 'Evidence']) }, { [FINDING]: ['Suite', 9] }],
];

const TYPES = {
  [RUN]: ['Observatory run', 'One Observatory run of Drupal main: status, commit, results and what changed since the previous run. Written by the Observatory import; edits are replaced on the next import.'],
  [PAGE]: ['Observatory page', 'One page the axe crawl scanned in one run, with its measurements. Written by the Observatory import.'],
  [FINDING]: ['Observatory finding', 'One axe rule result on one page in one run, with how many elements matched. Written by the Observatory import.'],
};

const MODULE_OF = { string: 'core', integer: 'core', float: 'core', datetime: 'datetime', link: 'link', entity_reference: 'core', text_long: 'text', list_string: 'options' };

function write(name, data) {
  // Drupal stores dependency lists sorted; match it, so the files equal what
  // the site keeps.
  for (const [key, list] of Object.entries(data.dependencies ?? {})) {
    data.dependencies[key] = [...new Set(list)].sort();
  }
  fs.writeFileSync(path.join(OUT, `${name}.yml`), yaml.dump({ langcode: 'en', status: true, ...data }, { lineWidth: -1, noRefs: true, sortKeys: false }));
}

function storageSettings(type, s) {
  switch (type) {
    case 'string': return { max_length: s.max_length, case_sensitive: false, is_ascii: false };
    case 'integer': return { unsigned: false, size: 'normal' };
    case 'datetime': return { datetime_type: 'datetime' };
    case 'entity_reference': return { target_type: s.target };
    case 'list_string': return { allowed_values: s.values, allowed_values_function: '' };
    default: return {};
  }
}

function fieldSettings(type, s) {
  switch (type) {
    case 'integer':
    case 'float': return { min: null, max: null, prefix: '', suffix: s.unit ?? '' };
    case 'link': return { title: 1, link_type: 16 };
    case 'text_long': return { allowed_formats: {} };
    case 'entity_reference': return {
      handler: `default:${s.target}`,
      handler_settings: { target_bundles: Object.fromEntries(s.bundles.map((b) => [b, b])), sort: { field: '_none' }, auto_create: false },
    };
    default: return {};
  }
}

function formatter(type, s) {
  switch (type) {
    case 'string': return ['string', { link_to_entity: false }];
    case 'integer': return ['number_integer', { thousand_separator: ',', prefix_suffix: true }];
    case 'float': return ['number_decimal', { thousand_separator: ',', decimal_separator: '.', scale: s.scale ?? 2, prefix_suffix: true }];
    case 'datetime': return ['datetime_custom', { timezone_override: 'UTC', date_format: 'Y-m-d H:i:s T' }];
    case 'link': return ['link', { trim_length: 80, url_only: false, url_plain: false, rel: '', target: '' }];
    case 'entity_reference': return ['entity_reference_label', { link: true }];
    case 'text_long': return ['text_default', {}];
    case 'list_string': return ['list_default', {}];
    default: throw new Error(`no formatter for ${type}`);
  }
}

function formatterModule(type) {
  return { datetime: 'datetime', link: 'link', text_long: 'text', list_string: 'options' }[type] ?? null;
}

// Start from no generated files, so a removed definition leaves no file
// behind. Only .yml files are removed, never the folder or anything else.
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT).filter((f) => f.endsWith('.yml'))) {
  fs.rmSync(path.join(OUT, f));
}

// Content types and the vocabulary.
for (const [type, [name, description]] of Object.entries(TYPES)) {
  write(`node.type.${type}`, { dependencies: {}, name, type, description, help: null, new_revision: false, preview_mode: 0, display_submitted: false });
}
write('taxonomy.vocabulary.observatory_axe_rule', {
  dependencies: {}, name: 'Axe rules', vid: 'observatory_axe_rule',
  description: 'axe-core rules that Observatory runs reported. Each term lists the findings for its rule.', weight: 0, new_revision: false,
});

// Fields.
const bundleFields = {};
const addStorage = (entityType, name, type, s) => write(`field.storage.${entityType}.${name}`, {
  dependencies: { module: [...new Set([entityType === 'node' ? 'node' : 'taxonomy', MODULE_OF[type] === 'core' ? null : MODULE_OF[type], type === 'entity_reference' && s.target === 'taxonomy_term' ? 'taxonomy' : null].filter(Boolean))] },
  id: `${entityType}.${name}`, field_name: name, entity_type: entityType, type, settings: storageSettings(type, s), module: MODULE_OF[type],
  locked: false, cardinality: s.cardinality ?? 1, translatable: false, indexes: {}, persist_with_no_fields: false, custom_storage: false,
});
const addField = (entityType, bundle, bundleConfig, name, type, s, label) => write(`field.field.${entityType}.${bundle}.${name}`, {
  dependencies: {
    config: [`field.storage.${entityType}.${name}`, bundleConfig, ...(type === 'entity_reference' ? s.bundles.map((b) => (s.target === 'node' ? `node.type.${b}` : `taxonomy.vocabulary.${b}`)) : [])]
      .filter((v, i, a) => a.indexOf(v) === i && !(v === bundleConfig && i > 1)),
    ...(['datetime', 'link', 'text_long', 'list_string'].includes(type) ? { module: [MODULE_OF[type]] } : {}),
  },
  id: `${entityType}.${bundle}.${name}`, field_name: name, entity_type: entityType, bundle, label, description: '',
  required: false, translatable: false, default_value: [], default_value_callback: '', settings: fieldSettings(type, s), field_type: type,
});
for (const [name, type, s, bundles] of FIELDS) {
  addStorage('node', name, type, s);
  for (const [bundle, [label, weight]] of Object.entries(bundles)) {
    addField('node', bundle, `node.type.${bundle}`, name, type, s, label);
    (bundleFields[bundle] ??= []).push({ name, type, s, label, weight });
  }
}
addStorage('taxonomy_term', 'field_obs_rule_url', 'link', {});
addField('taxonomy_term', 'observatory_axe_rule', 'taxonomy.vocabulary.observatory_axe_rule', 'field_obs_rule_url', 'link', {}, 'Rule documentation');

// Full displays: every field, labels inline except the summary.
for (const [bundle, fields] of Object.entries(bundleFields)) {
  const content = {};
  const modules = new Set(['user']);
  for (const f of fields) {
    const [type, settings] = formatter(f.type, f.s);
    const m = formatterModule(f.type);
    if (m) {
      modules.add(m);
    }
    content[f.name] = { type, label: f.type === 'text_long' ? 'hidden' : 'inline', settings, third_party_settings: {}, weight: f.weight, region: 'content' };
  }
  write(`core.entity_view_display.node.${bundle}.default`, {
    dependencies: { config: [...fields.map((f) => `field.field.node.${bundle}.${f.name}`), `node.type.${bundle}`], module: [...modules].sort() },
    id: `node.${bundle}.default`, targetEntityType: 'node', bundle, mode: 'default', content, hidden: { links: true },
  });
}
write('core.entity_view_display.taxonomy_term.observatory_axe_rule.default', {
  dependencies: { config: ['field.field.taxonomy_term.observatory_axe_rule.field_obs_rule_url', 'taxonomy.vocabulary.observatory_axe_rule'], module: ['link', 'text'] },
  id: 'taxonomy_term.observatory_axe_rule.default', targetEntityType: 'taxonomy_term', bundle: 'observatory_axe_rule', mode: 'default',
  content: {
    description: { type: 'text_default', label: 'hidden', settings: {}, third_party_settings: {}, weight: 0, region: 'content' },
    field_obs_rule_url: { type: 'link', label: 'inline', settings: { trim_length: 80, url_only: false, url_plain: false, rel: '', target: '' }, third_party_settings: {}, weight: 1, region: 'content' },
  },
  hidden: {},
});

// Views.
const fieldsByName = Object.fromEntries(FIELDS.map(([name, type, s]) => [name, { type, s }]));
function viewField(name, label, extra = {}) {
  if (name === 'title') {
    return { id: 'title', table: 'node_field_data', field: 'title', relationship: 'none', plugin_id: 'field', label, entity_type: 'node', entity_field: 'title', type: 'string', settings: { link_to_entity: true }, ...extra };
  }
  const f = fieldsByName[name];
  const [type, settings] = formatter(f.type, f.s);
  return { id: name, table: `node__${name}`, field: name, relationship: 'none', plugin_id: 'field', label, entity_type: 'node', entity_field: name, type, settings, ...extra };
}
const bundleFilter = (bundle) => ({ id: 'type', table: 'node_field_data', field: 'type', plugin_id: 'bundle', entity_type: 'node', entity_field: 'type', value: { [bundle]: bundle } });
const publishedFilter = { id: 'status', table: 'node_field_data', field: 'status', plugin_id: 'boolean', value: '1', group: 1, expose: { operator: '' }, entity_type: 'node', entity_field: 'status' };
const runArgument = (field) => ({
  [`${field}_target_id`]: {
    id: `${field}_target_id`, table: `node__${field}`, field: `${field}_target_id`, relationship: 'none', plugin_id: 'numeric',
    default_action: 'default', default_argument_type: 'node', default_argument_options: {}, exception: { value: 'all' },
    summary_options: {}, specify_validation: true, validate: { type: 'none', fail: 'not found' }, entity_type: 'node', entity_field: field,
  },
});
const listFilter = (name, label, identifier) => ({
  [`${name}_value`]: {
    id: `${name}_value`, table: `node__${name}`, field: `${name}_value`, relationship: 'none', plugin_id: 'list_field', operator: 'or', value: {}, group: 1, exposed: true,
    expose: { operator_id: `${name}_value_op`, label, description: '', use_operator: false, operator: `${name}_value_op`, identifier, required: false, remember: false, multiple: false, remember_roles: { authenticated: 'authenticated' }, reduce: false },
    entity_type: 'node', entity_field: name,
  },
});
function table(fieldIds, caption, defaultSort, order = 'desc') {
  return {
    type: 'table',
    options: {
      grouping: [], row_class: '', default_row_class: true, override: true, sticky: false, caption, summary: '', description: '',
      columns: Object.fromEntries(fieldIds.map((f) => [f, f])),
      // The default column's own default_sort_order wins over `order`.
      info: Object.fromEntries(fieldIds.map((f) => [f, { sortable: true, default_sort_order: f === defaultSort ? order : 'asc', align: '', separator: '', empty_column: false, responsive: '' }])),
      default: defaultSort, empty_table: true, order,
    },
  };
}
function view(id, label, description, fields, configDeps, display) {
  const used = Object.keys(fields).filter((f) => f !== 'title');
  write(`views.view.${id}`, {
    dependencies: { config: [...new Set([...used.map((f) => `field.storage.node.${f}`), ...configDeps])], module: ['node', 'user', ...new Set(used.map((f) => formatterModule(fieldsByName[f].type)).filter(Boolean))] },
    id, label, module: 'views', description, tag: 'observatory', base_table: 'node_field_data', base_field: 'nid',
    display,
  });
}
const defaults = (extra) => ({
  access: { type: 'perm', options: { perm: 'access content' } },
  cache: { type: 'tag', options: {} },
  query: { type: 'views_query', options: { query_comment: '', disable_sql_rewrite: false, distinct: false, replica: false, query_tags: [] } },
  exposed_form: { type: 'basic', options: { submit_button: 'Apply', reset_button: true, reset_button_label: 'Reset', exposed_sorts_label: 'Sort by', expose_sort_order: true, sort_asc_label: 'Asc', sort_desc_label: 'Desc' } },
  row: { type: 'fields', options: {} },
  relationships: {},
  display_extenders: {},
  ...extra,
});
const empty = (text) => ({ area_text_custom: { id: 'area_text_custom', table: 'views', field: 'area_text_custom', relationship: 'none', plugin_id: 'text_custom', empty: true, content: text, tokenize: false } });

const runFields = {
  title: viewField('title', 'Run (started, status)'),
  field_obs_status: viewField('field_obs_status', 'Status'),
  field_obs_commit: viewField('field_obs_commit', 'Commit', { alter: { alter_text: false, trim: true, max_length: 12, word_boundary: false, ellipsis: false, html: false } }),
  field_obs_pages_scanned: viewField('field_obs_pages_scanned', 'Pages scanned'),
  field_obs_violations: viewField('field_obs_violations', 'Axe violations'),
  field_obs_not_in_baseline: viewField('field_obs_not_in_baseline', 'Not in baseline'),
  field_obs_lighthouse: viewField('field_obs_lighthouse', 'Lighthouse'),
  field_obs_log_errors: viewField('field_obs_log_errors', 'Log errors'),
  field_obs_log_warnings: viewField('field_obs_log_warnings', 'Log warnings'),
  field_obs_metric_changes: viewField('field_obs_metric_changes', 'Metric changes'),
};
view('observatory_runs', 'Observatory runs', 'All imported Observatory runs, newest first.', runFields, [`node.type.${RUN}`, 'field.storage.node.field_obs_started'], {
  default: {
    id: 'default', display_title: 'Default', display_plugin: 'default', position: 0,
    display_options: defaults({
      title: 'Observatory runs',
      fields: runFields,
      pager: { type: 'full', options: { items_per_page: 50, offset: 0, id: 0, total_pages: null, tags: { previous: 'Previous', next: 'Next', first: 'First', last: 'Last' }, expose: { items_per_page: false, items_per_page_label: 'Items per page', items_per_page_options: '5, 10, 25, 50', items_per_page_options_all: false, items_per_page_options_all_label: '- All -', offset: false, offset_label: 'Offset' }, quantity: 9 } },
      sorts: { field_obs_started_value: { id: 'field_obs_started_value', table: 'node__field_obs_started', field: 'field_obs_started_value', relationship: 'none', plugin_id: 'datetime', order: 'DESC', granularity: 'second', exposed: false, entity_type: 'node', entity_field: 'field_obs_started' } },
      filters: { status: publishedFilter, type: bundleFilter(RUN) },
      arguments: {},
      style: table(Object.keys(runFields), 'Observatory runs of Drupal main, newest first', ''),
      empty: empty('No runs are imported yet. Run <code>node scripts/drupal-test.mjs publish</code> in the Observatory repository.'),
      header: { result: { id: 'result', table: 'views', field: 'result', relationship: 'none', plugin_id: 'result', empty: false, content: 'Showing @start to @end of @total runs.' } },
    }),
  },
  page_1: { id: 'page_1', display_title: 'Page', display_plugin: 'page', position: 1, display_options: { path: 'observatory', display_extenders: {} } },
});

const pageFields = {
  title: viewField('title', 'Page'),
  field_obs_path: viewField('field_obs_path', 'Path'),
  field_obs_http_status: viewField('field_obs_http_status', 'HTTP'),
  field_obs_violations: viewField('field_obs_violations', 'Violations'),
  field_obs_not_in_baseline: viewField('field_obs_not_in_baseline', 'Not in baseline'),
  field_obs_needs_review: viewField('field_obs_needs_review', 'Needs review'),
  field_obs_requests: viewField('field_obs_requests', 'Requests'),
  field_obs_transfer_bytes: viewField('field_obs_transfer_bytes', 'Transferred'),
  field_obs_co2e: viewField('field_obs_co2e', 'CO2e (modelled)'),
  field_obs_lh_lcp: viewField('field_obs_lh_lcp', 'Lighthouse LCP'),
};
view('observatory_pages', 'Observatory pages of a run', 'The pages one run scanned; shown on the run.', pageFields, [`node.type.${PAGE}`], {
  default: {
    id: 'default', display_title: 'Default', display_plugin: 'default', position: 0,
    display_options: defaults({
      title: 'Pages scanned in this run',
      fields: pageFields,
      pager: { type: 'none', options: { offset: 0, items_per_page: 0 } },
      sorts: { field_obs_path_value: { id: 'field_obs_path_value', table: 'node__field_obs_path', field: 'field_obs_path_value', relationship: 'none', plugin_id: 'standard', order: 'ASC', exposed: false, entity_type: 'node', entity_field: 'field_obs_path' } },
      filters: { status: publishedFilter, type: bundleFilter(PAGE) },
      arguments: runArgument('field_obs_run'),
      style: table(Object.keys(pageFields), 'Pages scanned in this run', 'field_obs_path', 'asc'),
      empty: empty('This run has no scanned pages.'),
    }),
  },
  run: { id: 'run', display_title: 'Pages of a run', display_plugin: 'block', position: 1, display_options: { block_description: 'Observatory: pages of this run', display_extenders: {} } },
});

const findingFields = {
  title: viewField('title', 'Finding'),
  field_obs_result: viewField('field_obs_result', 'Result'),
  field_obs_impact: viewField('field_obs_impact', 'Impact'),
  field_obs_wcag: viewField('field_obs_wcag', 'WCAG', { group_rows: true, delta_limit: 0, delta_offset: 0, delta_reversed: false, delta_first_last: false, multi_type: 'separator', separator: ', ' }),
  field_obs_elements: viewField('field_obs_elements', 'Elements'),
  field_obs_new: viewField('field_obs_new', 'New since previous run'),
  field_obs_suite: viewField('field_obs_suite', 'Suite'),
};
const findingSorts = {
  field_obs_result_value: { id: 'field_obs_result_value', table: 'node__field_obs_result', field: 'field_obs_result_value', relationship: 'none', plugin_id: 'standard', order: 'DESC', exposed: false, entity_type: 'node', entity_field: 'field_obs_result' },
  title: { id: 'title', table: 'node_field_data', field: 'title', relationship: 'none', plugin_id: 'standard', order: 'ASC', exposed: false, entity_type: 'node', entity_field: 'title' },
};
view('observatory_findings', 'Observatory findings', 'Axe findings: all runs with filters, and the findings of one run or one page.', findingFields, [`node.type.${FINDING}`], {
  default: {
    id: 'default', display_title: 'Default', display_plugin: 'default', position: 0,
    display_options: defaults({
      title: 'Axe findings',
      fields: findingFields,
      pager: { type: 'full', options: { items_per_page: 100, offset: 0, id: 0, total_pages: null, tags: { previous: 'Previous', next: 'Next', first: 'First', last: 'Last' }, expose: { items_per_page: false, items_per_page_label: 'Items per page', items_per_page_options: '5, 10, 25, 50', items_per_page_options_all: false, items_per_page_options_all_label: '- All -', offset: false, offset_label: 'Offset' }, quantity: 9 } },
      sorts: findingSorts,
      filters: {
        status: publishedFilter,
        type: bundleFilter(FINDING),
        ...listFilter('field_obs_result', 'Result', 'result'),
        ...listFilter('field_obs_impact', 'Impact', 'impact'),
        ...listFilter('field_obs_new', 'New since previous run', 'new'),
        ...listFilter('field_obs_suite', 'Suite', 'suite'),
      },
      arguments: {},
      style: table(Object.keys(findingFields), 'Axe findings, violations first', 'field_obs_result'),
      empty: empty('No findings match.'),
      header: { result: { id: 'result', table: 'views', field: 'result', relationship: 'none', plugin_id: 'result', empty: false, content: 'Showing @start to @end of @total findings.' } },
    }),
  },
  page_1: { id: 'page_1', display_title: 'All findings', display_plugin: 'page', position: 1, display_options: { path: 'observatory/findings', display_extenders: {} } },
  run: {
    id: 'run', display_title: 'Findings of a run', display_plugin: 'block', position: 2,
    display_options: {
      block_description: 'Observatory: findings of this run', title: 'Axe findings in this run',
      defaults: { arguments: false, filters: false, filter_groups: false, pager: false, title: false },
      arguments: runArgument('field_obs_run'),
      filters: { status: publishedFilter, type: bundleFilter(FINDING) },
      filter_groups: { operator: 'AND', groups: { 1: 'AND' } },
      pager: { type: 'none', options: { offset: 0, items_per_page: 0 } },
      display_extenders: {},
    },
  },
  page_findings: {
    id: 'page_findings', display_title: 'Findings of a page', display_plugin: 'block', position: 3,
    display_options: {
      block_description: 'Observatory: findings on this page', title: 'Axe findings on this page',
      defaults: { arguments: false, filters: false, filter_groups: false, pager: false, title: false },
      arguments: runArgument('field_obs_page'),
      filters: { status: publishedFilter, type: bundleFilter(FINDING) },
      filter_groups: { operator: 'AND', groups: { 1: 'AND' } },
      pager: { type: 'none', options: { offset: 0, items_per_page: 0 } },
      display_extenders: {},
    },
  },
});

// Blocks on run and page nodes, in the default theme's content region.
function block(id, viewId, displayId, label, bundle, weight) {
  write(`block.block.${id}`, {
    dependencies: { config: [`views.view.${viewId}`], module: ['node', 'views'], theme: [THEME] },
    id, theme: THEME, region: 'content', weight, provider: null, plugin: `views_block:${viewId}-${displayId}`,
    settings: { id: `views_block:${viewId}-${displayId}`, label, label_display: 'visible', provider: 'views', context_mapping: {}, views_label: '', items_per_page: null },
    visibility: { 'entity_bundle:node': { id: 'entity_bundle:node', negate: false, context_mapping: { node: '@node.node_route_context:node' }, bundles: { [bundle]: bundle } } },
  });
}
block(`${THEME}_observatory_run_pages`, 'observatory_pages', 'run', 'Pages scanned in this run', RUN, 20);
block(`${THEME}_observatory_run_findings`, 'observatory_findings', 'run', 'Axe findings in this run', RUN, 21);
block(`${THEME}_observatory_page_findings`, 'observatory_findings', 'page_findings', 'Axe findings on this page', PAGE, 20);

process.stdout.write(`Wrote ${fs.readdirSync(OUT).length} files to ${path.relative(ROOT, OUT)}\n`);
