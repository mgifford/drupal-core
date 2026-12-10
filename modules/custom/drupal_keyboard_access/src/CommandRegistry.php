<?php

namespace Drupal\drupal_keyboard_access;

use Drupal\Core\Menu\LocalActionManagerInterface;
use Drupal\Core\Menu\MenuLinkManagerInterface;
use Drupal\Core\Session\AccountInterface;
use Drupal\Core\StringTranslation\TranslatableMarkup;
use Drupal\Core\Url;
use Symfony\Component\Routing\Exception\InvalidParameterException;
use Symfony\Component\Routing\Exception\MissingMandatoryParametersException;
use Symfony\Component\Routing\Exception\RouteNotFoundException;

/**
 * Merges the trusted registry with accessible admin menu links and local actions.
 *
 * Dynamic commands are read-only route destinations. They cannot supply
 * executable handlers or imported JavaScript.
 */
final class CommandRegistry {

  public function __construct(
    protected MenuLinkManagerInterface $menuLinkManager,
    protected LocalActionManagerInterface $localActionManager,
  ) {}

  /**
   * Returns definitions this account may actually reach.
   */
  public function definitions(AccountInterface $account): array {
    $definitions = Commands::definitions();
    $seenRoutes = [];
    foreach ($definitions as $definition) {
      if (!empty($definition['route'])) {
        $seenRoutes[$this->routeKey($definition['route'], $definition['route_parameters'] ?? [])] = TRUE;
      }
    }

    foreach ($this->menuLinkManager->getDefinitions() as $plugin_id => $definition) {
      if (($definition['menu_name'] ?? '') !== 'admin' || empty($definition['route_name']) || empty($definition['title'])) {
        continue;
      }
      $route = $definition['route_name'];
      $parameters = $definition['route_parameters'] ?? [];
      $key = $this->routeKey($route, $parameters);
      if (isset($seenRoutes[$key])) {
        continue;
      }
      $id = 'menu_link.' . $this->safeId($plugin_id);
      if (isset($definitions[$id])) {
        continue;
      }
      $definitions[$id] = [
        'label' => $definition['title'],
        'description' => new TranslatableMarkup('Existing administrative menu link.'),
        'default' => NULL,
        'route' => $route,
        'route_parameters' => $parameters,
        'scope' => 'administration',
      ];
      $seenRoutes[$key] = TRUE;
    }

    foreach ($this->localActionManager->getDefinitions() as $plugin_id => $definition) {
      if (empty($definition['route_name']) || empty($definition['title'])) {
        continue;
      }
      $route = $definition['route_name'];
      $parameters = $definition['route_parameters'] ?? [];
      $key = $this->routeKey($route, $parameters);
      if (isset($seenRoutes[$key])) {
        continue;
      }
      $id = 'local_action.' . $this->safeId($plugin_id);
      if (isset($definitions[$id])) {
        continue;
      }
      $definitions[$id] = [
        'label' => $definition['title'],
        'description' => new TranslatableMarkup('Existing local action.'),
        'default' => NULL,
        'route' => $route,
        'route_parameters' => $parameters,
        'scope' => 'administration',
      ];
      $seenRoutes[$key] = TRUE;
    }

    foreach ($definitions as $id => $definition) {
      if (empty($definition['route'])) {
        continue;
      }
      try {
        $url = Url::fromRoute($definition['route'], $definition['route_parameters'] ?? []);
        if (!$url->access($account)) {
          unset($definitions[$id]);
        }
      }
      catch (RouteNotFoundException | MissingMandatoryParametersException | InvalidParameterException) {
        unset($definitions[$id]);
      }
    }

    uasort($definitions, static fn (array $a, array $b): int => strcasecmp((string) $a['label'], (string) $b['label']));
    return $definitions;
  }

  private function routeKey(string $route, array $parameters): string {
    ksort($parameters);
    return $route . '|' . serialize($parameters);
  }

  private function safeId(string $id): string {
    $safe = strtolower(preg_replace('/[^a-z0-9_.-]+/i', '-', $id) ?? '');
    $safe = trim($safe, '-.');
    if ($safe === '') {
      $safe = substr(hash('sha256', $id), 0, 16);
    }
    return substr($safe, 0, 100);
  }

}
