#!/usr/bin/env node
/**
 * Static consistency checks for fixtures/recipes/keyboard_access_demo.
 * This does not apply the recipe or prove Drupal config actions will save.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const RECIPE = path.join(ROOT, 'fixtures/recipes/keyboard_access_demo/recipe.yml');
const MODULE = path.join(ROOT, 'modules/custom/drupal_keyboard_access/drupal_keyboard_access.info.yml');
const PERMISSIONS = path.join(ROOT, 'modules/custom/drupal_keyboard_access/drupal_keyboard_access.permissions.yml');
const STATIC_COMMANDS = path.join(ROOT, 'reports/experiments/keyboard-shortcuts/commands.json');
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

for (const file of [RECIPE, MODULE, PERMISSIONS, STATIC_COMMANDS]) {
  check(fs.existsSync(file), `missing ${path.relative(ROOT, file)}`);
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
const recipe = yaml.load(fs.readFileSync(RECIPE, 'utf8'));
const moduleInfo = yaml.load(fs.readFileSync(MODULE, 'utf8'));
const permissions = yaml.load(fs.readFileSync(PERMISSIONS, 'utf8'));
const staticCommands = JSON.parse(fs.readFileSync(STATIC_COMMANDS, 'utf8')).commands;
const staticIds = new Set(staticCommands.map((command) => command.id));

check(recipe && typeof recipe === 'object', 'recipe.yml is not a mapping');
check(recipe.name && recipe.type, 'recipe needs name and type');
check(Array.isArray(recipe.install) && recipe.install.includes('drupal_keyboard_access'), 'recipe must install drupal_keyboard_access');
check(moduleInfo.core_version_requirement?.includes('^11') && moduleInfo.core_version_requirement?.includes('^12'), 'module must declare Drupal 11 and 12');
check(permissions['use experimental keyboard access'], 'missing use permission');

const actions = recipe.config?.actions ?? {};
const allowedActions = new Set(['createIfNotExists', 'grantPermission', 'grantPermissions', 'grantPermissionsForEachNodeType', 'simpleConfigUpdate']);
for (const [id, action] of Object.entries(actions)) {
  for (const name of Object.keys(action)) {
    check(allowedActions.has(name), `${id}: unsupported action ${name}`);
  }
  if (id === 'user.role.keyboard_access_demo') {
    const role = action.createIfNotExists ?? {};
    check(role.id === 'keyboard_access_demo', 'role ID must match');
    check(Array.isArray(role.permissions) && role.permissions.includes('use experimental keyboard access'), 'role must grant the module permission');
  }
  if (id === 'drupal_keyboard_access.settings') {
    const overrides = action.simpleConfigUpdate?.site_overrides ?? {};
    for (const commandId of Object.keys(overrides)) {
      check(staticIds.has(commandId) || commandId.startsWith('menu_link.') || commandId.startsWith('local_action.'), `unknown example site override ID: ${commandId}`);
    }
  }
}
check(actions['drupal_keyboard_access.settings']?.simpleConfigUpdate?.site_overrides, 'recipe should set example site defaults');
if (failures.length) {
  console.error(`Keyboard recipe check failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Keyboard recipe consistency check passed: ${Object.keys(actions).length} actions.`);
console.log('Static check only: the recipe and Drupal config actions were not applied.');
