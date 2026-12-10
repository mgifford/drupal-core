<?php

declare(strict_types=1);

namespace Drupal\form_outline;

use Drupal\Core\Render\Element;

/**
 * Collects explicit section metadata from a built form render array.
 *
 * Only details and fieldset elements with a non-empty title are sections.
 * The builder never derives sections from arbitrary headings in the DOM.
 */
final class FormOutlineBuilder {

  /**
   * Collects sections and marks them with data attributes.
   *
   * @param array $form
   *   A built form render array, passed by reference.
   *
   * @return array
   *   Section metadata keyed by stable section ID. Each item has id, label,
   *   level and parent.
   */
  public function collect(array &$form): array {
    $sections = [];
    $this->walk($form, $sections, NULL, 1);
    return $sections;
  }

  /**
   * Walks one level of the form tree.
   *
   * @param array $form
   *   The form or form subtree.
   * @param array $sections
   *   Collected sections, modified by reference.
   * @param string|null $parent_id
   *   The nearest ancestor section ID, or NULL.
   * @param int $level
   *   The outline level for sections at this depth.
   */
  private function walk(array &$form, array &$sections, ?string $parent_id, int $level): void {
    foreach (Element::children($form) as $key) {
      if (!isset($form[$key]) || !is_array($form[$key])) {
        continue;
      }
      $element = &$form[$key];

      if (($element['#access'] ?? NULL) === FALSE) {
        unset($element);
        continue;
      }
      if (!empty($element['#form_outline_exclude'])) {
        unset($element);
        continue;
      }

      $type = $element['#type'] ?? NULL;

      // A vertical tabs container is not a section, but its details children
      // are. The JavaScript activates the matching vertical tab before it
      // opens and focuses the target.
      $child_parent = $parent_id;
      $child_level = $level;

      if (in_array($type, ['details', 'fieldset'], TRUE)
        && !empty($element['#title'])
        && empty($element['#attributes']['hidden'])) {
        $label = trim(strip_tags((string) $element['#title']));
        if ($label !== '') {
          $id = $this->sectionId($element, $key);
          $element['#attributes'] = $element['#attributes'] ?? [];
          if (empty($element['#id'])) {
            $element['#id'] = $id;
          }
          if (empty($element['#attributes']['id'])) {
            $element['#attributes']['id'] = $id;
          }
          $element['#attributes']['data-form-outline-section'] = 'true';
          $element['#attributes']['data-form-outline-label'] = $label;
          $element['#attributes']['data-form-outline-level'] = (string) $level;
          if ($parent_id !== NULL) {
            $element['#attributes']['data-form-outline-parent'] = $parent_id;
          }

          $sections[$id] = [
            'id' => $id,
            'label' => $label,
            'level' => $level,
            'parent' => $parent_id,
          ];

          $child_parent = $id;
          $child_level = $level + 1;
        }
      }

      $this->walk($element, $sections, $child_parent, $child_level);
      unset($element);
    }
  }

  /**
   * Returns a stable, valid section ID.
   *
   * Existing valid IDs are kept. Otherwise the ID is derived from the render
   * array parents, so it survives AJAX rebuilds of the same element.
   */
  private function sectionId(array $element, string|int $key): string {
    $existing = $element['#attributes']['id'] ?? $element['#id'] ?? NULL;
    if (is_string($existing) && preg_match('/^[A-Za-z][A-Za-z0-9_:.-]*$/', $existing)) {
      return $existing;
    }
    $parents = $element['#array_parents'] ?? [(string) $key];
    $path = implode('][', array_map('strval', is_array($parents) ? $parents : [(string) $key]));
    return 'form-outline-' . substr(hash('sha256', $path), 0, 16);
  }

}
