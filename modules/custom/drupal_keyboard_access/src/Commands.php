<?php

namespace Drupal\drupal_keyboard_access;

use Drupal\Core\StringTranslation\TranslatableMarkup;

/**
 * Defines commands once for preferences, discovery, help and execution.
 *
 * The IDs in the shared core set match the static Observatory experiment:
 * navigation.command_palette, help.shortcuts, navigation.main_content and
 * form.first_error. Drupal-specific destinations and safe authoring commands
 * extend that set.
 */
final class Commands {

  /**
   * Returns the fixed, trusted command registry.
   */
  public static function definitions(): array {
    return [
      'navigation.command_palette' => [
        'label' => new TranslatableMarkup('Open command palette'),
        'description' => new TranslatableMarkup('Search administrative pages and commands.'),
        'default' => 'Alt+Shift+K',
        'action' => 'palette',
        'scope' => 'administration',
      ],
      'help.shortcuts' => [
        'label' => new TranslatableMarkup('Show keyboard shortcuts'),
        'description' => new TranslatableMarkup('Read your effective shortcut bindings.'),
        'default' => 'Alt+Shift+H',
        'action' => 'help',
        'scope' => 'administration',
      ],
      'navigation.main_content' => [
        'label' => new TranslatableMarkup('Jump to main content'),
        'description' => new TranslatableMarkup('Move focus to the main landmark.'),
        'default' => 'Alt+Shift+M',
        'action' => 'main',
        'scope' => 'administration',
      ],
      'navigation.search' => [
        'label' => new TranslatableMarkup('Focus administrative search'),
        'description' => new TranslatableMarkup('Move focus to the first visible search field in the administration interface.'),
        'default' => 'Alt+Shift+F',
        'action' => 'search',
        'scope' => 'administration',
      ],
      'form.first_error' => [
        'label' => new TranslatableMarkup('Find first validation error'),
        'description' => new TranslatableMarkup('Focus the first visible invalid form control, if available.'),
        'default' => 'Alt+Shift+E',
        'action' => 'first_error',
        'scope' => 'form',
      ],
      'form.outline_toggle' => [
        'label' => new TranslatableMarkup('Toggle form outline'),
        'description' => new TranslatableMarkup('Show or hide the Form Outline when that experiment is enabled on the form.'),
        'default' => 'Alt+Shift+O',
        'action' => 'outline_toggle',
        'scope' => 'form',
      ],
      'form.collapse_all' => [
        'label' => new TranslatableMarkup('Collapse all form sections'),
        'description' => new TranslatableMarkup('Collapse the details sections in the current form.'),
        'default' => 'Alt+Shift+C',
        'action' => 'collapse_all',
        'scope' => 'form',
      ],
      'form.expand_all' => [
        'label' => new TranslatableMarkup('Expand all form sections'),
        'description' => new TranslatableMarkup('Expand the details sections in the current form.'),
        'default' => 'Alt+Shift+X',
        'action' => 'expand_all',
        'scope' => 'form',
      ],
      'form.first_image_alt' => [
        'label' => new TranslatableMarkup('Find image needing alternative text'),
        'description' => new TranslatableMarkup('Focus the first visible image alternative text field without a value.'),
        'default' => NULL,
        'action' => 'first_image_alt',
        'scope' => 'form',
      ],
      'navigation.admin' => [
        'label' => new TranslatableMarkup('Administration'),
        'description' => new TranslatableMarkup('Open the administration overview.'),
        'default' => NULL,
        'route' => 'system.admin',
        'scope' => 'administration',
      ],
      'navigation.content' => [
        'label' => new TranslatableMarkup('Content'),
        'description' => new TranslatableMarkup('Find and manage content.'),
        'default' => NULL,
        'route' => 'system.admin_content',
        'scope' => 'administration',
      ],
      'navigation.structure' => [
        'label' => new TranslatableMarkup('Structure'),
        'description' => new TranslatableMarkup('Manage content types, fields, menus and blocks.'),
        'default' => NULL,
        'route' => 'system.admin_structure',
        'scope' => 'administration',
      ],
      'navigation.people' => [
        'label' => new TranslatableMarkup('People'),
        'description' => new TranslatableMarkup('Manage users and accounts.'),
        'default' => NULL,
        'route' => 'entity.user.collection',
        'scope' => 'administration',
      ],
      'navigation.modules' => [
        'label' => new TranslatableMarkup('Extend'),
        'description' => new TranslatableMarkup('Find and manage modules.'),
        'default' => NULL,
        'route' => 'system.modules_list',
        'scope' => 'administration',
      ],
      'navigation.permissions' => [
        'label' => new TranslatableMarkup('Permissions'),
        'description' => new TranslatableMarkup('Manage roles and access control.'),
        'default' => NULL,
        'route' => 'entity.user_role.collection',
        'scope' => 'administration',
      ],
      'preferences.open' => [
        'label' => new TranslatableMarkup('Keyboard preferences'),
        'description' => new TranslatableMarkup('Customize, disable or restore shortcuts.'),
        'default' => NULL,
        'route' => 'drupal_keyboard_access.preferences',
        'scope' => 'administration',
      ],
      'documentation.open' => [
        'label' => new TranslatableMarkup('Keyboard documentation'),
        'description' => new TranslatableMarkup('Open the printable personalized keyboard reference.'),
        'default' => NULL,
        'route' => 'drupal_keyboard_access.documentation',
        'scope' => 'administration',
      ],
    ];
  }

  /**
   * Returns proposed defaults, including unassigned commands.
   *
   * Site defaults may replace or disable an optional inherited binding. A user
   * override is resolved later and always takes precedence.
   */
  public static function defaults(array $site_overrides = []): array {
    $defaults = array_map(static fn ($command) => $command['default'], self::definitions());
    foreach ($site_overrides as $id => $binding) {
      if (array_key_exists($id, $defaults)) {
        $defaults[$id] = $binding;
      }
    }
    return $defaults;
  }

  /**
   * Returns known external conflict entries from the attributed catalogue.
   */
  public static function knownConflicts(): array {
    $file = dirname(__DIR__) . '/known-conflicts.json';
    if (!is_file($file)) {
      return [];
    }
    $data = json_decode((string) file_get_contents($file), TRUE);
    return is_array($data['entries'] ?? NULL) ? $data['entries'] : [];
  }

}
