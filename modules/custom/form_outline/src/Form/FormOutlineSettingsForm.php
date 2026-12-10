<?php

declare(strict_types=1);

namespace Drupal\form_outline\Form;

use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Entity\ContentEntityTypeInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Form\ConfigFormBase;
use Drupal\Core\Form\FormStateInterface;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Configures where the form outline is available.
 */
final class FormOutlineSettingsForm extends ConfigFormBase {

  /**
   * Constructs a FormOutlineSettingsForm.
   */
  public function __construct(
    ConfigFactoryInterface $config_factory,
    protected readonly EntityTypeManagerInterface $entityTypeManager,
  ) {
    parent::__construct($config_factory);
  }

  /**
   * {@inheritdoc}
   */
  public static function create(ContainerInterface $container): static {
    return new static(
      $container->get('config.factory'),
      $container->get('entity_type.manager'),
    );
  }

  /**
   * {@inheritdoc}
   */
  public function getFormId(): string {
    return 'form_outline_settings';
  }

  /**
   * {@inheritdoc}
   */
  protected function getEditableConfigNames(): array {
    return ['form_outline.settings'];
  }

  /**
   * {@inheritdoc}
   */
  public function buildForm(array $form, FormStateInterface $form_state): array {
    $config = $this->config('form_outline.settings');

    $form['enabled'] = [
      '#type' => 'checkbox',
      '#title' => $this->t('Enable the form outline'),
      '#default_value' => (bool) $config->get('enabled'),
      '#description' => $this->t('When disabled, forms keep their normal appearance and no outline JavaScript is loaded.'),
    ];

    $entity_types = [];
    foreach ($this->entityTypeManager->getDefinitions() as $id => $definition) {
      if ($definition instanceof ContentEntityTypeInterface) {
        $entity_types[$id] = (string) $definition->getLabel();
      }
    }
    asort($entity_types);

    $form['entity_types'] = [
      '#type' => 'checkboxes',
      '#title' => $this->t('Content entity types'),
      '#options' => $entity_types,
      '#default_value' => $config->get('entity_types') ?? [],
      '#description' => $this->t('Start with node. Other content entity forms can be added after testing.'),
    ];

    $form['bundles'] = [
      '#type' => 'textarea',
      '#title' => $this->t('Bundles'),
      '#default_value' => implode("\n", $config->get('bundles') ?? []),
      '#rows' => 4,
      '#description' => $this->t('One entity_type:bundle per line, for example <code>node:article</code>. Leave empty to apply to all bundles of the selected entity types.'),
    ];

    $form['form_modes'] = [
      '#type' => 'textarea',
      '#title' => $this->t('Form modes'),
      '#default_value' => implode("\n", $config->get('form_modes') ?? []),
      '#rows' => 3,
      '#description' => $this->t('One form mode machine name per line, for example <code>default</code> or <code>node.article.teaser</code>. Leave empty to apply to all form modes.'),
    ];

    $form['minimum_sections'] = [
      '#type' => 'number',
      '#title' => $this->t('Minimum number of sections'),
      '#default_value' => (int) ($config->get('minimum_sections') ?? 3),
      '#min' => 1,
      '#max' => 50,
      '#required' => TRUE,
      '#description' => $this->t('The outline is not shown on forms with fewer sections than this.'),
    ];

    $form['default_state'] = [
      '#type' => 'select',
      '#title' => $this->t('Initial section state'),
      '#options' => [
        'default' => $this->t('Leave the form as built'),
        'collapsed' => $this->t('Collapse all sections'),
        'expanded' => $this->t('Expand all sections'),
      ],
      '#default_value' => $config->get('default_state') ?? 'collapsed',
      '#description' => $this->t('A stored preference on the author’s device takes precedence.'),
    ];

    $form['show_errors'] = [
      '#type' => 'checkbox',
      '#title' => $this->t('Show validation error counts in the outline'),
      '#default_value' => (bool) $config->get('show_errors'),
      '#description' => $this->t('Counts come from Drupal form items that are marked with an error. The outline does not replace Drupal’s error messages.'),
    ];

    $form['show_bulk_controls'] = [
      '#type' => 'checkbox',
      '#title' => $this->t('Show bulk expand and collapse controls'),
      '#default_value' => (bool) $config->get('show_bulk_controls'),
    ];

    return parent::buildForm($form, $form_state);
  }

  /**
   * {@inheritdoc}
   */
  public function validateForm(array &$form, FormStateInterface $form_state): void {
    foreach (['bundles', 'form_modes'] as $key) {
      $values = [];
      $lines = preg_split('/\R/', (string) $form_state->getValue($key)) ?: [];
      foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '') {
          continue;
        }
        $pattern = $key === 'bundles'
          ? '/^[a-z0-9_]+:[a-z0-9_]+$/'
          : '/^[a-z0-9_.]+$/';
        if (!preg_match($pattern, $line)) {
          $form_state->setErrorByName($key, $this->t('@value is not a valid @key value.', [
            '@value' => $line,
            '@key' => $key === 'bundles' ? 'entity_type:bundle' : 'form mode',
          ]));
          continue;
        }
        $values[] = $line;
      }
      $form_state->setValue($key, array_values(array_unique($values)));
    }
    parent::validateForm($form, $form_state);
  }

  /**
   * {@inheritdoc}
   */
  public function submitForm(array &$form, FormStateInterface $form_state): void {
    $entity_types = array_values(array_filter($form_state->getValue('entity_types') ?? []));
    $bundles = $form_state->getValue('bundles') ?? [];
    $form_modes = $form_state->getValue('form_modes') ?? [];

    $this->config('form_outline.settings')
      ->set('enabled', (bool) $form_state->getValue('enabled'))
      ->set('entity_types', $entity_types)
      ->set('bundles', $bundles)
      ->set('form_modes', $form_modes)
      ->set('minimum_sections', (int) $form_state->getValue('minimum_sections'))
      ->set('default_state', $form_state->getValue('default_state'))
      ->set('show_errors', (bool) $form_state->getValue('show_errors'))
      ->set('show_bulk_controls', (bool) $form_state->getValue('show_bulk_controls'))
      ->save();

    parent::submitForm($form, $form_state);
  }

}
