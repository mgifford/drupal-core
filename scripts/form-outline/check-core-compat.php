<?php

/**
 * Static Form Outline compatibility checks against the checked-out Drupal core.
 *
 * This does not install or execute Drupal. It checks that the APIs, libraries,
 * core recipe and upstream-tree cleanliness the module relies on are present.
 */

declare(strict_types=1);

$root = dirname(__DIR__, 2);
$failures = [];
$checks = 0;
$check = static function (bool $condition, string $message) use (&$failures, &$checks): void {
  $checks++;
  if (!$condition) {
    $failures[] = $message;
  }
};

$info = (string) file_get_contents($root . '/modules/custom/form_outline/form_outline.info.yml');
$check(str_contains($info, 'core_version_requirement: ^11 || ^12'), 'module must declare Drupal 11 and 12');
$check(is_file($root . '/core/lib/Drupal/Core/Entity/ContentEntityFormInterface.php'), 'ContentEntityFormInterface is missing');
$check(is_file($root . '/core/lib/Drupal/Core/Render/Element.php'), 'Render Element helper is missing');
$check(is_file($root . '/core/lib/Drupal/Core/Render/Element/Details.php'), 'Details render element is missing');
$check(is_file($root . '/core/lib/Drupal/Core/Render/Element/Fieldset.php'), 'Fieldset render element is missing');

$libraries = (string) file_get_contents($root . '/core/core.libraries.yml');
foreach (['once', 'drupal.announce', 'drupal.displace'] as $library) {
  $check((bool) preg_match('/^' . preg_quote($library, '/') . ':/m', $libraries), "core library $library is missing");
}

$recipe = $root . '/fixtures/recipes/form_outline_demo/recipe.yml';
$check(is_file($recipe), 'demonstration recipe is missing');
$check(str_contains((string) file_get_contents($recipe), 'basic_html_format_editor'), 'recipe must include the core basic_html_format_editor recipe');
$check(str_contains((string) file_get_contents($recipe), 'form_outline'), 'recipe must install form_outline');

$module = (string) file_get_contents($root . '/modules/custom/form_outline/form_outline.module');
$check(str_contains($module, 'form_outline.builder'), 'module must use the builder service');
$check(str_contains($module, "data-form-outline"), 'module must expose the outline marker');

$js = (string) file_get_contents($root . '/modules/custom/form_outline/js/form_outline.js');
$check(str_contains($js, 'Drupal.behaviors.formOutline'), 'module JS behavior is missing');
$check(str_contains($js, "once('form-outline'"), 'module JS must use once()');
$check(str_contains($js, 'Drupal.announce'), 'module JS must use Drupal.announce');

$git = [];
exec('git -C ' . escapeshellarg($root) . ' diff --quiet -- core 2>&1', $git, $git_status);
$check($git_status === 0, 'tracked core files have local modifications');

if ($failures) {
  fwrite(STDERR, "Form Outline static compatibility failed:\n- " . implode("\n- ", $failures) . "\n");
  exit(1);
}
echo "PASS: $checks static Form Outline compatibility checks against the checked-out core.\n";
echo "This is not a Drupal install or runtime test.\n";
