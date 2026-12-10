<?php

namespace Drupal\drupal_keyboard_access\Form;

use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Form\FormBase;
use Drupal\Core\Form\FormStateInterface;
use Drupal\Core\Session\AccountInterface;
use Drupal\drupal_keyboard_access\CommandRegistry;
use Drupal\drupal_keyboard_access\Commands;
use Drupal\drupal_keyboard_access\ConflictCatalogue;
use Drupal\drupal_keyboard_access\Keymap;
use Drupal\user\UserDataInterface;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Personal preferences for optional administrative shortcuts.
 */
final class PreferencesForm extends FormBase {

  public function __construct(
    protected UserDataInterface $userData,
    protected AccountInterface $account,
    protected CommandRegistry $registry,
    protected ConflictCatalogue $conflicts,
    protected ConfigFactoryInterface $configFactory,
  ) {}

  public static function create(ContainerInterface $container): static {
    return new static(
      $container->get('user.data'),
      $container->get('current_user'),
      $container->get('drupal_keyboard_access.registry'),
      $container->get('drupal_keyboard_access.conflicts'),
      $container->get('config.factory'),
    );
  }

  public function getFormId(): string {
    return 'drupal_keyboard_access_preferences';
  }

  public function buildForm(array $form, FormStateInterface $form_state): array {
    $saved = $this->userData->get('drupal_keyboard_access', $this->account->id(), 'keymap') ?? [];
    $overrides = $saved['overrides'] ?? [];
    $enabled = $saved['enabled'] ?? TRUE;
    $site = $this->configFactory->get('drupal_keyboard_access.settings')->get('site_overrides') ?? [];
    $defaults = Commands::defaults($site);
    $effective = Keymap::resolve($defaults, $overrides, $enabled, array_keys($site));
    $definitions = $this->registry->definitions($this->account);
    $base = Commands::definitions();
    $form['#cache']['max-age'] = 0;
    $form['intro'] = ['#markup' => $this->t('<p>Experimental shortcuts may conflict with browsers, keyboard layouts or assistive technology. You can disable all shortcuts without losing your preferences. Normal controls and the palette remain available.</p><p>Enter combinations such as Alt+Shift+K or Control+Shift+M. These are examples, not guaranteed safe bindings. Character-only shortcuts, sequences, function keys and Control+Alt are not supported in this prototype.</p>')];
    $form['enabled'] = ['#type' => 'checkbox', '#title' => $this->t('Enable optional keyboard shortcuts'), '#default_value' => $enabled];
    $form['commands'] = ['#type' => 'container', '#tree' => TRUE];
    foreach ($definitions as $id => $command) {
      $site_binding = array_key_exists($id, $site) ? $site[$id] : NULL;
      $entry = $effective[$id] ?? ['binding' => NULL, 'source' => 'default', 'conflict' => FALSE];
      $mode = array_key_exists($id, $overrides) ? ($overrides[$id] === NULL ? 'off' : 'custom') : 'default';
      $warnings = $this->conflicts->warningsFor($entry['binding'] ?? '');
      $description_parts = [
        (string) $command['description'],
        $this->t('Drupal default: @default.', ['@default' => $base[$id]['default'] ?? $this->t('not assigned')]),
        $this->t('Site default: @site.', ['@site' => array_key_exists($id, $site) ? ($site[$id] ?? $this->t('disabled')) : $this->t('none')]),
        $this->t('Currently active: @active.', ['@active' => $entry['binding'] ?? ($entry['conflict'] ? $this->t('inactive due to conflict') : $this->t('not assigned or disabled'))]),
      ];
      if ($warnings) {
        $description_parts[] = $this->t('Potential external conflict: @environments. Evidence is attributed in the catalogue and is not a guarantee.', [
          '@environments' => implode(', ', array_map(static fn ($warning) => $warning['environment'], $warnings)),
        ]);
      }
      $form['commands'][$id] = [
        '#type' => 'fieldset',
        '#title' => $command['label'],
        '#description' => implode(' ', $description_parts),
      ];
      $form['commands'][$id]['mode'] = [
        '#type' => 'select',
        '#title' => $this->t('Binding for @command', ['@command' => $command['label']]),
        '#options' => ['default' => $this->t('Use inherited default'), 'custom' => $this->t('Customize'), 'off' => $this->t('Disable')],
        '#default_value' => $mode,
      ];
      $form['commands'][$id]['binding'] = [
        '#type' => 'textfield',
        '#title' => $this->t('Personal shortcut for @command', ['@command' => $command['label']]),
        '#description' => $this->t('Used only when Customize is selected. An existing browser or assistive technology shortcut may take precedence.'),
        '#default_value' => is_string($overrides[$id] ?? NULL) ? $overrides[$id] : '',
        '#maxlength' => 48,
      ];
    }

    $form['transfer'] = [
      '#type' => 'details',
      '#title' => $this->t('Portable keymap (import and export)'),
      '#description' => $this->t('The format is versioned JSON. Import never executes code. Unknown command identifiers are retained but inactive.'),
      '#open' => FALSE,
    ];
    $form['transfer']['export'] = [
      '#type' => 'textarea',
      '#title' => $this->t('Current personal keymap'),
      '#value' => json_encode([
        'schema_version' => 1,
        'enabled' => $enabled,
        'overrides' => $overrides,
      ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
      '#rows' => 8,
      '#attributes' => ['readonly' => 'readonly'],
    ];
    $form['transfer']['import'] = [
      '#type' => 'textarea',
      '#title' => $this->t('Import keymap JSON'),
      '#rows' => 8,
      '#description' => $this->t('Paste a schema version 1 keymap. Unknown IDs are kept but inactive.'),
    ];

    $form['actions'] = ['#type' => 'actions'];
    $form['actions']['submit'] = ['#type' => 'submit', '#value' => $this->t('Save preferences')];
    $form['actions']['import'] = [
      '#type' => 'submit',
      '#value' => $this->t('Import keymap'),
      '#submit' => ['::importKeymap'],
      '#limit_validation_errors' => [],
    ];
    $form['actions']['reset'] = [
      '#type' => 'submit',
      '#value' => $this->t('Restore defaults'),
      '#submit' => ['::restoreDefaults'],
      '#limit_validation_errors' => [],
    ];
    return $form;
  }

  public function validateForm(array &$form, FormStateInterface $form_state): void {
    $overrides = [];
    $groups = [];
    $definitions = $this->registry->definitions($this->account);
    $site = $this->configFactory->get('drupal_keyboard_access.settings')->get('site_overrides') ?? [];
    $defaults = Commands::defaults($site);
    foreach ($definitions as $id => $command) {
      $value = $form_state->getValue(['commands', $id]) ?? [];
      $mode = $value['mode'] ?? 'default';
      if ($mode === 'off') {
        $overrides[$id] = NULL;
        continue;
      }
      $binding = $defaults[$id] ?? NULL;
      if ($mode === 'custom') {
        $binding = Keymap::normalize((string) ($value['binding'] ?? ''));
        if ($binding === NULL) {
          $form_state->setError($form['commands'][$id]['binding'], $this->t('Enter a supported modifier and one letter or digit.'));
          continue;
        }
        $overrides[$id] = $binding;
      }
      if ($binding !== NULL) {
        $groups[$binding][] = $id;
      }
    }
    // Allow saving a global opt-out even if duplicate assignments exist.
    if ($form_state->getValue('enabled')) {
      foreach ($groups as $binding => $ids) {
        if (count($ids) > 1) {
          foreach ($ids as $id) {
            $form_state->setError($form['commands'][$id]['mode'], $this->t('The binding @binding is assigned to more than one command. Change or disable one of the bindings.', ['@binding' => $binding]));
          }
        }
      }
    }
    $form_state->set('validated_overrides', $overrides);
  }

  public function submitForm(array &$form, FormStateInterface $form_state): void {
    $existing = $this->userData->get('drupal_keyboard_access', $this->account->id(), 'keymap') ?? [];
    $known = array_keys($this->registry->definitions($this->account));
    $unknown = array_diff_key($existing['overrides'] ?? [], array_flip($known));
    $overrides = ($form_state->get('validated_overrides') ?? []) + $unknown;
    $this->userData->set('drupal_keyboard_access', $this->account->id(), 'keymap', [
      'schema_version' => 1,
      'enabled' => (bool) $form_state->getValue('enabled'),
      'overrides' => $overrides,
    ]);
    $this->messenger()->addStatus($this->t('Keyboard preferences saved.'));
    $form_state->setRedirect('drupal_keyboard_access.preferences');
  }

  public function importKeymap(array &$form, FormStateInterface $form_state): void {
    $raw = (string) $form_state->getValue('transfer')['import'];
    $decoded = json_decode($raw, TRUE);
    if (!is_array($decoded) || ($decoded['schema_version'] ?? NULL) !== 1 || !is_bool($decoded['enabled'] ?? NULL) || !is_array($decoded['overrides'] ?? NULL)) {
      $this->messenger()->addError($this->t('The imported keymap must be a schema version 1 object with enabled and overrides. The existing keymap was not changed.'));
      $form_state->setRedirect('drupal_keyboard_access.preferences');
      return;
    }
    $overrides = [];
    foreach ($decoded['overrides'] as $id => $binding) {
      if (!is_string($id) || !preg_match('/^[a-z0-9][a-z0-9_.-]{1,120}$/', $id)) {
        $this->messenger()->addError($this->t('The imported keymap contains an invalid command identifier.'));
        $form_state->setRedirect('drupal_keyboard_access.preferences');
        return;
      }
      if ($binding === NULL) {
        $overrides[$id] = NULL;
        continue;
      }
      $normalized = is_string($binding) ? Keymap::normalize($binding) : NULL;
      if ($normalized === NULL) {
        $this->messenger()->addError($this->t('The imported keymap contains an invalid binding for @id.', ['@id' => $id]));
        $form_state->setRedirect('drupal_keyboard_access.preferences');
        return;
      }
      $overrides[$id] = $normalized;
    }
    $this->userData->set('drupal_keyboard_access', $this->account->id(), 'keymap', [
      'schema_version' => 1,
      'enabled' => $decoded['enabled'],
      'overrides' => $overrides,
    ]);
    $this->messenger()->addStatus($this->t('Imported @count override(s). Unknown identifiers remain inactive.', ['@count' => count($overrides)]));
    $form_state->setRedirect('drupal_keyboard_access.preferences');
  }

  public function restoreDefaults(array &$form, FormStateInterface $form_state): void {
    $this->userData->delete('drupal_keyboard_access', $this->account->id(), 'keymap');
    $this->messenger()->addStatus($this->t('Experimental defaults restored.'));
    $form_state->setRedirect('drupal_keyboard_access.preferences');
  }

}
