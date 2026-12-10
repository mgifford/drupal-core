<?php

namespace Drupal\drupal_keyboard_access\Form;

use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Form\ConfigFormBase;
use Drupal\Core\Form\FormStateInterface;
use Drupal\drupal_keyboard_access\Commands;
use Drupal\drupal_keyboard_access\Keymap;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Site-level optional shortcut defaults.
 */
final class SiteDefaultsForm extends ConfigFormBase {

  public function __construct(ConfigFactoryInterface $config_factory) {
    parent::__construct($config_factory);
  }

  public static function create(ContainerInterface $container): static {
    return new static($container->get('config.factory'));
  }

  public function getFormId(): string {
    return 'drupal_keyboard_access_site_defaults';
  }

  protected function getEditableConfigNames(): array {
    return ['drupal_keyboard_access.settings'];
  }

  public function buildForm(array $form, FormStateInterface $form_state): array {
    $config = $this->config('drupal_keyboard_access.settings');
    $overrides = $config->get('site_overrides') ?? [];
    $form['intro'] = ['#markup' => $this->t('<p>Optional site defaults sit between Drupal defaults and individual user overrides. A user override always wins. Leave a command out to inherit its Drupal default; use null to disable its optional site default.</p>')];
    $form['site_overrides'] = [
      '#type' => 'textarea',
      '#title' => $this->t('Site overrides (JSON)'),
      '#default_value' => json_encode((object) $overrides, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
      '#rows' => 10,
      '#description' => $this->t('A JSON object mapping stable command IDs to a binding string or null. Example: {"content.preview": "Alt+Shift+V", "navigation.toggle": null}. Unknown IDs are retained but inactive.'),
    ];
    $form['known'] = [
      '#type' => 'details',
      '#title' => $this->t('Known command IDs'),
      '#open' => FALSE,
    ];
    $known = [];
    foreach (Commands::definitions() as $id => $command) {
      $known[] = $id . ': ' . $command['label'] . ' (' . ($command['default'] ?? $this->t('no default')) . ')';
    }
    $form['known']['list'] = ['#markup' => '<ul><li>' . implode('</li><li>', array_map(static fn ($line) => htmlspecialchars($line, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'), $known)) . '</li></ul>'];
    return parent::buildForm($form, $form_state);
  }

  public function validateForm(array &$form, FormStateInterface $form_state): void {
    $decoded = json_decode((string) $form_state->getValue('site_overrides'), TRUE);
    if (!is_array($decoded) || array_is_list($decoded)) {
      $form_state->setErrorByName('site_overrides', $this->t('Enter a JSON object mapping command IDs to bindings or null.'));
      return;
    }
    $clean = [];
    foreach ($decoded as $id => $binding) {
      if (!is_string($id) || !preg_match('/^[a-z0-9][a-z0-9_.-]{1,120}$/', $id)) {
        $form_state->setErrorByName('site_overrides', $this->t('@id is not a valid command identifier.', ['@id' => (string) $id]));
        continue;
      }
      if ($binding === NULL) {
        $clean[$id] = NULL;
        continue;
      }
      $normalized = is_string($binding) ? Keymap::normalize($binding) : NULL;
      if ($normalized === NULL) {
        $form_state->setErrorByName('site_overrides', $this->t('@id has an invalid binding. Use a supported modifier and one letter or digit.', ['@id' => $id]));
        continue;
      }
      $clean[$id] = $normalized;
    }
    $form_state->set('site_overrides_clean', $clean);
    parent::validateForm($form, $form_state);
  }

  public function submitForm(array &$form, FormStateInterface $form_state): void {
    $this->config('drupal_keyboard_access.settings')
      ->set('site_overrides', $form_state->get('site_overrides_clean') ?? [])
      ->save();
    parent::submitForm($form, $form_state);
  }

}
