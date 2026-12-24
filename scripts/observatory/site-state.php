<?php

/**
 * @file
 * Prints the site's default and admin themes and its installed themes.
 *
 * Upstream Drupal core has no `config:get`, so the axe crawl reads the theme
 * state of a disposable installation with this script instead of Drush. Run
 * it from the Drupal root:
 *
 *   php .observatory/site-state.php
 *
 * Output, one line of JSON:
 *   {"default":"olivero","admin":"default_admin","installed":["olivero",...]}
 *
 * It only reads. See docs/testing/RUN.md.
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

$theme = \Drupal::config('system.theme');
$installed = array_keys(\Drupal::service('theme_handler')->listInfo());
sort($installed);

print json_encode([
  'default' => $theme->get('default'),
  'admin' => $theme->get('admin'),
  'installed' => $installed,
], JSON_UNESCAPED_SLASHES) . "\n";
