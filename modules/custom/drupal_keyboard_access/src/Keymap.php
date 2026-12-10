<?php

namespace Drupal\drupal_keyboard_access;

/**
 * Pure keymap validation and resolution for the experimental module.
 */
final class Keymap {

  /**
   * Normalize an intentionally limited, modifier-plus-letter/digit grammar.
   *
   * Returns NULL for invalid input. No single characters, sequences, physical
   * key codes or Ctrl+Alt (often AltGraph). This is not an external conflict
   * detector. The same grammar is used in the browser.
   */
  public static function normalize(string $binding): ?string {
    $parts = array_map('strtolower', array_map('trim', explode('+', $binding)));
    $key = array_pop($parts);
    if (!preg_match('/^[a-z0-9]$/D', $key ?? '') || !$parts) {
      return NULL;
    }
    $aliases = ['ctrl' => 'control', 'cmd' => 'meta', 'command' => 'meta', 'option' => 'alt'];
    $modifiers = array_map(static fn ($part) => $aliases[$part] ?? $part, $parts);
    $order = ['control' => 'Control', 'alt' => 'Alt', 'shift' => 'Shift', 'meta' => 'Meta'];
    if (array_diff($modifiers, array_keys($order)) || count(array_unique($modifiers)) !== count($modifiers)) {
      return NULL;
    }
    if (!array_intersect($modifiers, ['control', 'alt', 'meta']) || (in_array('control', $modifiers, TRUE) && in_array('alt', $modifiers, TRUE))) {
      return NULL;
    }
    return implode('+', array_intersect_key($order, array_flip($modifiers))) . '+' . strtoupper($key);
  }

  /**
   * Resolve defaults and overrides without silently taking over another key.
   *
   * An explicit valid override wins against inherited defaults. Multiple
   * overrides or multiple defaults for the same binding are all inactive.
   * All commands conservatively share a scope. Invalid overrides fail closed.
   */
  public static function resolve(array $defaults, array $overrides, bool $enabled = TRUE, array $site_ids = []): array {
    $effective = [];
    $groups = [];
    foreach ($defaults as $id => $default) {
      $custom = array_key_exists($id, $overrides);
      $candidate = $custom ? $overrides[$id] : $default;
      $binding = is_string($candidate) ? self::normalize($candidate) : NULL;
      $effective[$id] = [
        'binding' => $enabled ? $binding : NULL,
        'source' => $custom ? ($candidate === NULL ? 'disabled' : 'custom') : (in_array($id, $site_ids, TRUE) ? 'site' : 'default'),
        'conflict' => FALSE,
      ];
      if ($enabled && $binding !== NULL) {
        $groups[$binding][] = $id;
      }
    }
    foreach ($groups as $ids) {
      if (count($ids) < 2) {
        continue;
      }
      $custom_ids = array_values(array_filter($ids, static fn ($id) => array_key_exists($id, $overrides)));
      foreach ($ids as $id) {
        if (count($custom_ids) === 1 && $id === $custom_ids[0]) {
          continue;
        }
        $effective[$id]['binding'] = NULL;
        $effective[$id]['conflict'] = TRUE;
      }
    }
    return $effective;
  }

}
