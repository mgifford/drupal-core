#!/usr/bin/env node
/**
 * Static consistency checks for fixtures/recipes/form_outline_demo.
 *
 * This is not a Drupal recipe application and does not prove the config
 * entities will save. It catches broken YAML, unknown action keys and
 * component names that do not correspond to a declared field.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const RECIPE = path.join(ROOT, 'fixtures/recipes/form_outline_demo/recipe.yml');
const MODULE = path.join(ROOT, 'modules/custom/form_outline/form_outline.info.yml');
const IMAGE = path.join(ROOT, 'fixtures/form-outline/street.png');
const SEED = path.join(ROOT, 'scripts/form-outline/seed-demo.php');

const failures = [];
const check = (condition, message) => {
  if (!condition) failures.push(message);
};

for (const file of [RECIPE, MODULE, IMAGE, SEED]) {
  check(fs.existsSync(file), `missing ${path.relative(ROOT, file)}`);
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

const recipe = yaml.load(fs.readFileSync(RECIPE, 'utf8'));
const moduleInfo = yaml.load(fs.readFileSync(MODULE, 'utf8'));
check(recipe && typeof recipe === 'object', 'recipe.yml is not a mapping');
check(recipe.name && recipe.type, 'recipe needs name and type');
check(Array.isArray(recipe.install) && recipe.install.includes('form_outline'), 'recipe must install form_outline');
check(Array.isArray(recipe.recipes) && recipe.recipes.includes('core/recipes/basic_html_format_editor'), 'recipe must include basic_html_format_editor');
check(moduleInfo.core_version_requirement?.includes('^12'), 'form_outline must declare Drupal 12 compatibility');

const actions = recipe.config?.actions ?? {};
const allowedActions = new Set([
  'createIfNotExists', 'setComponents', 'setComponent', 'grantPermission',
  'grantPermissions', 'grantPermissionsForEachNodeType', 'simpleConfigUpdate',
  'set', 'addItemToSequence',
]);
const fieldNames = new Set();
for (const [id, action] of Object.entries(actions)) {
  for (const name of Object.keys(action)) {
    check(allowedActions.has(name), `${id}: unknown action ${name}`);
  }
  check(Object.keys(action).length > 0, `${id}: no actions`);

  if (id.startsWith('field.storage.')) {
    const values = action.createIfNotExists ?? {};
    check(values.id, `${id}: missing id`);
    check(values.field_name, `${id}: missing field_name`);
    check(values.entity_type, `${id}: missing entity_type`);
    check(values.type, `${id}: missing type`);
  }
  if (id.startsWith('field.field.')) {
    const values = action.createIfNotExists ?? {};
    check(values.field_name, `${id}: missing field_name`);
    check(values.bundle, `${id}: missing bundle`);
    fieldNames.add(values.field_name);
  }
  if (id.startsWith('core.entity_form_display.')) {
    check(action.createIfNotExists, `${id}: missing createIfNotExists`);
    const components = action.setComponents ?? [];
    check(Array.isArray(components) && components.length > 0, `${id}: no components`);
    for (const component of components) {
      check(component.name, `${id}: component without name`);
    }
  }
}

// A component is either a declared custom field or a core node form base field.
const baseFields = new Set(['title', 'body', 'path', 'status', 'promote', 'sticky', 'uid', 'created', 'changed', 'revision_log']);
for (const [id, action] of Object.entries(actions)) {
  if (!id.startsWith('core.entity_form_display.') || !action.setComponents) continue;
  for (const component of action.setComponents) {
    check(baseFields.has(component.name) || fieldNames.has(component.name), `${id}: unknown component ${component.name}`);
  }
}

if (failures.length) {
  console.error(`Recipe consistency check failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}

console.log(`Recipe consistency check passed: ${Object.keys(actions).length} config actions, ${fieldNames.size} custom fields.`);
console.log('This is a static check, not a Drupal recipe application.');
