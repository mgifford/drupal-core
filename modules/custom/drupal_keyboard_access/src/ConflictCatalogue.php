<?php

namespace Drupal\drupal_keyboard_access;

/**
 * Reads the attributed, partial external conflict catalogue.
 */
final class ConflictCatalogue {

  private ?array $entries = NULL;

  /**
   * Returns warnings for a normalized binding.
   */
  public function warningsFor(string $binding): array {
    if ($this->entries === NULL) {
      $file = dirname(__DIR__) . '/known-conflicts.json';
      $data = is_file($file) ? json_decode((string) file_get_contents($file), TRUE) : [];
      $this->entries = is_array($data['entries'] ?? NULL) ? $data['entries'] : [];
    }
    $warnings = [];
    $canonical = str_replace('Ctrl+', 'Control+', $binding);
    foreach ($this->entries as $entry) {
      $bindings = array_map(static fn ($item) => str_replace('Ctrl+', 'Control+', (string) $item), $entry['bindings'] ?? []);
      if (in_array($canonical, $bindings, TRUE)) {
        $warnings[] = $entry;
      }
    }
    return $warnings;
  }

  /**
   * Returns all warnings for a set of command bindings.
   */
  public function warningsForBindings(array $bindings): array {
    $warnings = [];
    foreach (array_unique(array_filter($bindings)) as $binding) {
      foreach ($this->warningsFor($binding) as $entry) {
        $warnings[$entry['id']] = $entry;
      }
    }
    return array_values($warnings);
  }

}
