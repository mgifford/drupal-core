<?php

/**
 * @file
 * Prints a one-time login link for user 1 of an Observatory site.
 *
 * Upstream core has no Drush, so there is no `drush uli`. `run` and
 * `results-site` copy this to .observatory/ of their sites. Run it from the
 * Drupal root inside the web container, for example in workspaces/results-site:
 *
 *   ddev exec php .observatory/login-link.php
 *
 * The link works once and expires; it is printed only to your terminal.
 */

declare(strict_types=1);

use Drupal\Core\DrupalKernel;
use Drupal\Core\Site\Settings;
use Drupal\user\Entity\User;
use Symfony\Component\HttpFoundation\Request;

if (PHP_SAPI !== 'cli') {
  exit(1);
}

$base = getenv('DDEV_PRIMARY_URL') ?: 'http://localhost';
$autoloader = require getcwd() . '/autoload.php';
DrupalKernel::bootEnvironment();
$kernel = new DrupalKernel('prod', $autoloader);
$kernel->setSitePath('sites/default');
Settings::initialize($kernel->getAppRoot(), $kernel->getSitePath(), $autoloader);
$kernel->boot();
$request = Request::create($base . '/');
$kernel->preHandle($request);
\Drupal::requestStack()->push($request);

$account = User::load(1);
if (!$account || !$account->isActive()) {
  fwrite(STDERR, "User 1 is missing or blocked.\n");
  exit(1);
}
echo user_pass_reset_url($account) . PHP_EOL;
