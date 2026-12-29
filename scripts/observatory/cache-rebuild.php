<?php

/**
 * @file
 * Rebuilds all caches and the router, like `drush cache:rebuild`.
 *
 * `core/scripts/drupal recipe:apply` never ends a request, so the routes of
 * new Views pages are not built until something rebuilds them. Upstream core
 * has no Drush; run this from the Drupal root inside the web container:
 *
 *   ddev exec php .observatory/cache-rebuild.php
 */

declare(strict_types=1);

use Drupal\Core\DrupalKernel;
use Drupal\Core\Site\Settings;
use Symfony\Component\HttpFoundation\Request;

if (PHP_SAPI !== 'cli') {
  exit(1);
}

$autoloader = require getcwd() . '/autoload.php';
DrupalKernel::bootEnvironment();
$kernel = new DrupalKernel('prod', $autoloader);
$kernel->setSitePath('sites/default');
Settings::initialize($kernel->getAppRoot(), $kernel->getSitePath(), $autoloader);
$kernel->boot();
$kernel->preHandle(Request::create('http://localhost/'));

drupal_flush_all_caches();
echo "caches rebuilt\n";
