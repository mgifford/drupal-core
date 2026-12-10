<?php

namespace Drupal\drupal_keyboard_access\Controller;

use Drupal\Core\Controller\ControllerBase;
use Drupal\Core\Url;
use Drupal\drupal_keyboard_access\CommandRegistry;
use Drupal\drupal_keyboard_access\Commands;
use Drupal\drupal_keyboard_access\Keymap;
use Drupal\user\UserDataInterface;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Printable, user-specific keyboard reference generated from the registry.
 */
final class DocumentationController extends ControllerBase {

  public function __construct(
    protected CommandRegistry $registry,
    protected UserDataInterface $userData,
  ) {}

  public static function create(ContainerInterface $container): static {
    return new static(
      $container->get('drupal_keyboard_access.registry'),
      $container->get('user.data'),
    );
  }

  public function build(): array {
    $account = $this->currentUser();
    $site_overrides = $this->config('drupal_keyboard_access.settings')->get('site_overrides') ?? [];
    $saved = $this->userData->get('drupal_keyboard_access', $account->id(), 'keymap') ?? [];
    $enabled = $saved['enabled'] ?? TRUE;
    $defaults = Commands::defaults($site_overrides);
    $effective = Keymap::resolve($defaults, $saved['overrides'] ?? [], $enabled, array_keys($site_overrides));
    $definitions = $this->registry->definitions($account);
    $base = Commands::definitions();
    $rows = [];
    foreach ($definitions as $id => $definition) {
      $entry = $effective[$id] ?? ['binding' => NULL, 'source' => 'default', 'conflict' => FALSE];
      $state = $entry['conflict'] ? $this->t('Inactive due to conflict') : match ($entry['source'] ?? 'default') {
        'custom' => $this->t('Personal override'),
        'disabled' => $this->t('Disabled'),
        'site' => $this->t('Site default'),
        default => $this->t('Drupal default'),
      };
      $rows[] = [
        $definition['label'],
        $base[$id]['default'] ?? $this->t('None'),
        array_key_exists($id, $site_overrides) ? ($site_overrides[$id] ?? $this->t('Disabled')) : $this->t('None'),
        $entry['binding'] ?? $this->t('No active shortcut'),
        $state,
      ];
    }
    $build['intro'] = ['#markup' => '<p>' . $this->t('This reference is generated from the command registry and your effective keymap. Print it for your own use. A missing or disabled shortcut does not remove the conventional control.') . '</p>'];
    $build['table'] = [
      '#type' => 'table',
      '#caption' => $this->t('Effective keyboard shortcuts'),
      '#header' => [$this->t('Command'), $this->t('Drupal default'), $this->t('Site'), $this->t('Your effective binding'), $this->t('State')],
      '#rows' => $rows,
      '#empty' => $this->t('No commands are available.'),
    ];
    $build['preferences'] = [
      '#type' => 'link',
      '#title' => $this->t('Change keyboard preferences'),
      '#url' => Url::fromRoute('drupal_keyboard_access.preferences'),
    ];
    $build['#cache'] = ['contexts' => ['user', 'languages:language_interface'], 'max-age' => 0];
    return $build;
  }

}
