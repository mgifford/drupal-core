<?php

/**
 * @file
 * Standalone checks for Drupal\form_outline\FormOutlineBuilder.
 *
 * There is no Composer vendor tree in this environment, so this test provides
 * a minimal Element::children() stub. It verifies the builder's traversal and
 * metadata, not Drupal's full form rendering.
 *
 * Run: php tests/php/form-outline-builder-test.php
 */

declare(strict_types=1);

namespace Drupal\Core\Render {

  /**
   * Minimal test stub for Drupal's Element helper.
   */
  final class Element {

    /**
     * Returns child keys that do not start with a hash.
     */
    public static function children(array $elements): array {
      return array_values(array_filter(
        array_keys($elements),
        static fn ($key): bool => !str_starts_with((string) $key, '#'),
      ));
    }

  }

}

namespace {

  require __DIR__ . '/../../modules/custom/form_outline/src/FormOutlineBuilder.php';

  use Drupal\form_outline\FormOutlineBuilder;

  $failures = [];
  $check = static function (bool $condition, string $message) use (&$failures): void {
    if (!$condition) {
      $failures[] = $message;
    }
  };

  $form = [
    '#type' => 'form',
    'title' => ['#type' => 'textfield', '#title' => 'Title'],
    'content' => [
      '#type' => 'details',
      '#title' => 'Content',
      '#attributes' => ['id' => 'edit-content'],
      'body' => ['#type' => 'textarea', '#title' => 'Body'],
      'media' => [
        '#type' => 'details',
        '#title' => 'Media <em>details</em>',
        'alt' => ['#type' => 'textfield', '#title' => 'Alternative text'],
      ],
    ],
    'tags' => ['#type' => 'fieldset', '#title' => 'Tags'],
    'hidden_section' => ['#type' => 'details', '#title' => 'Hidden', '#access' => FALSE],
    'untitled' => ['#type' => 'details'],
    'advanced' => [
      '#type' => 'vertical_tabs',
      'menu' => ['#type' => 'details', '#title' => 'Menu settings'],
    ],
    'items' => [
      0 => ['#type' => 'details', '#title' => 'Numeric child'],
    ],
  ];

  $builder = new FormOutlineBuilder();
  $sections = $builder->collect($form);

  $check(count($sections) === 5, 'Expected five sections, got ' . count($sections));
  $check(isset($sections['edit-content']), 'Existing valid ID was not kept.');
  $check($sections['edit-content']['label'] === 'Content', 'Content label mismatch.');
  $check($sections['edit-content']['parent'] === NULL, 'Content should be top level.');

  $media_id = array_key_first(array_filter(
    $sections,
    static fn (array $section): bool => $section['label'] === 'Media details',
  ));
  $check($media_id !== NULL, 'Nested Media section was not found.');
  if ($media_id !== NULL) {
    $check($sections[$media_id]['parent'] === 'edit-content', 'Media parent mismatch.');
    $check($sections[$media_id]['level'] === 2, 'Media level mismatch.');
    $check($form['content']['media']['#attributes']['data-form-outline-parent'] === 'edit-content', 'Parent attribute missing.');
  }

  $check($form['tags']['#attributes']['data-form-outline-section'] === 'true', 'Fieldset was not marked.');
  $check(!isset($form['hidden_section']['#attributes']['data-form-outline-section']), 'Inaccessible section was marked.');
  $check(!isset($form['untitled']['#attributes']['data-form-outline-section']), 'Untitled section was marked.');

  $menu_id = array_key_first(array_filter(
    $sections,
    static fn (array $section): bool => $section['label'] === 'Menu settings',
  ));
  $check($menu_id !== NULL, 'Details inside vertical tabs were not collected.');
  $check($form['advanced']['menu']['#attributes']['data-form-outline-section'] === 'true', 'Vertical tab child was not marked.');

  $numeric_id = array_key_first(array_filter(
    $sections,
    static fn (array $section): bool => $section['label'] === 'Numeric child',
  ));
  $check($numeric_id !== NULL, 'Details under a numeric render-array key were not collected.');
  if ($numeric_id !== NULL) {
    $check($form['items'][0]['#attributes']['data-form-outline-section'] === 'true', 'Numeric-key section was not marked.');
  }

  if ($failures) {
    fwrite(STDERR, "FAIL\n- " . implode("\n- ", $failures) . "\n");
    exit(1);
  }

  echo "PASS: FormOutlineBuilder collected " . count($sections) . " sections, including a nested section, a vertical tab child and a numeric render-array key.\n";
}
