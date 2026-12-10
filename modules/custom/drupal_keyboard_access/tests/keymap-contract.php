<?php

/**
 * Compares the shared command IDs and defaults across the static experiment and
 * the Drupal module. Runs without Drupal, Composer or PHPUnit.
 */

namespace Drupal\Core\StringTranslation {
  final class TranslatableMarkup {
    public function __construct(private string $string) {}
    public function __toString(): string { return $this->string; }
  }
}

namespace {
  require __DIR__ . '/../src/Commands.php';
  require __DIR__ . '/../src/Keymap.php';

  use Drupal\drupal_keyboard_access\Commands;
  use Drupal\drupal_keyboard_access\Keymap;

  $root = dirname(__DIR__, 4);
  $static = json_decode((string) file_get_contents($root . '/reports/experiments/keyboard-shortcuts/commands.json'), TRUE);
  $defaults = json_decode((string) file_get_contents($root . '/reports/experiments/keyboard-shortcuts/default-keymap.json'), TRUE);
  $module = Commands::definitions();
  $moduleDefaults = Commands::defaults();
  $shared = [
    'navigation.command_palette',
    'help.shortcuts',
    'navigation.main_content',
    'navigation.search',
    'form.first_error',
    'form.outline_toggle',
    'form.collapse_all',
    'form.expand_all',
    'navigation.content',
    'navigation.modules',
    'navigation.permissions',
    'preferences.open',
    'documentation.open',
  ];
  $failures = [];
  $staticById = [];
  foreach ($static['commands'] as $command) {
    $staticById[$command['id']] = $command;
  }
  foreach ($shared as $id) {
    if (!isset($staticById[$id])) {
      $failures[] = "Static registry is missing $id";
      continue;
    }
    if (!isset($module[$id])) {
      $failures[] = "Module registry is missing $id";
      continue;
    }
    $staticDefault = $defaults['bindings'][$id] ?? NULL;
    $moduleDefault = $moduleDefaults[$id] ?? NULL;
    if ($staticDefault !== $moduleDefault) {
      $failures[] = "$id default differs: static=" . var_export($staticDefault, TRUE) . ' module=' . var_export($moduleDefault, TRUE);
    }
    $staticNormalized = is_string($staticDefault) ? Keymap::normalize($staticDefault) : NULL;
    if (is_string($staticDefault) && $staticNormalized === NULL) {
      $failures[] = "$id has a static default the module grammar rejects: $staticDefault";
    }
  }
  $staticCatalogue = hash_file('sha256', $root . '/reports/experiments/keyboard-shortcuts/known-conflicts.json');
  $moduleCatalogue = hash_file('sha256', __DIR__ . '/../known-conflicts.json');
  if ($staticCatalogue !== $moduleCatalogue) {
    $failures[] = 'Known-conflict catalogue copies differ';
  }
  if ($failures) {
    fwrite(STDERR, "Keyboard contract check failed:\n- " . implode("\n- ", $failures) . "\n");
    exit(1);
  }
  echo 'Keyboard contract check passed: ' . count($shared) . " shared IDs, defaults and conflict catalogue.\n";
}
