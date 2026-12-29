<?php

/**
 * @file
 * Brings a site's existing configuration in line with a recipe's config files.
 *
 * Applying a recipe again only adds configuration that is missing. The results
 * site keeps its configuration for months while the recipe changes, so after
 * `recipe:apply`, `results-site` runs this to import the changed files, the
 * way `drush config:import --partial` would:
 *
 *   php .observatory/sync-recipe-config.php .observatory/recipes/<name>/config
 *
 * Only configuration that exists already and differs is imported, through
 * Drupal's ConfigImporter, keeping each item's uuid. Nothing is deleted.
 * Prints a JSON list of the configuration names it updated.
 */

declare(strict_types=1);

use Drupal\Component\Utility\SortArray;
use Drupal\Core\Config\ConfigImporterException;
use Drupal\Core\Config\ConfigImporterFactory;
use Drupal\Core\Config\MemoryStorage;
use Drupal\Core\Config\StorageComparer;
use Drupal\Core\DrupalKernel;
use Drupal\Core\Serialization\Yaml;
use Drupal\Core\Site\Settings;
use Symfony\Component\HttpFoundation\Request;

if (PHP_SAPI !== 'cli') {
  exit(1);
}

$dir = $argv[1] ?? '';
if (!preg_match('#^\.observatory/recipes/[a-z0-9_]+/config$#', $dir) || !is_dir($dir)) {
  fwrite(STDERR, "Give the config folder of a recipe under .observatory/recipes/.\n");
  exit(2);
}

$autoloader = require getcwd() . '/autoload.php';
DrupalKernel::bootEnvironment();
$kernel = new DrupalKernel('prod', $autoloader);
$kernel->setSitePath('sites/default');
Settings::initialize($kernel->getAppRoot(), $kernel->getSitePath(), $autoloader);
$kernel->boot();
$kernel->preHandle(Request::create('http://localhost/'));

$active = \Drupal::service('config.storage');

// The import source: all active configuration, with the recipe's files laid
// over the items they change.
$source = new MemoryStorage();
foreach ($active->readMultiple($active->listAll()) as $name => $data) {
  $source->write($name, $data);
}
foreach ($active->getAllCollectionNames() as $collection) {
  $from = $active->createCollection($collection);
  $to = $source->createCollection($collection);
  foreach ($from->readMultiple($from->listAll()) as $name => $data) {
    $to->write($name, $data);
  }
}

$normal = static function (array $data): array {
  unset($data['uuid'], $data['_core']);
  // Views compute each display's cache metadata on save; the files leave it
  // out, so it is no difference.
  foreach (array_keys($data['display'] ?? []) as $display) {
    unset($data['display'][$display]['cache_metadata']);
  }
  if (empty($data['dependencies'])) {
    unset($data['dependencies']);
  }
  SortArray::sortByKeyRecursive($data);
  return $data;
};

$changed = [];
foreach (glob("$dir/*.yml") as $file) {
  $name = basename($file, '.yml');
  $current = $active->read($name);
  if ($current === FALSE) {
    // recipe:apply creates what is missing.
    continue;
  }
  $wanted = Yaml::decode(file_get_contents($file));
  if ($normal($current) === $normal($wanted)) {
    continue;
  }
  foreach (['uuid', '_core'] as $key) {
    if (isset($current[$key])) {
      $wanted[$key] = $current[$key];
    }
  }
  $source->write($name, $wanted);
  $changed[] = $name;
}

$comparer = new StorageComparer($source, $active);
if ($changed && $comparer->createChangelist()->hasChanges()) {
  $importer = \Drupal::service(ConfigImporterFactory::class)->get($comparer);
  try {
    $importer->import();
  }
  catch (ConfigImporterException $e) {
    fwrite(STDERR, implode("\n", $importer->getErrors() ?: [$e->getMessage()]) . "\n");
    exit(1);
  }
}

echo json_encode($changed) . "\n";
