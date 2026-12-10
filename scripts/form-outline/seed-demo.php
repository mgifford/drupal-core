<?php

/**
 * @file
 * Creates or updates the synthetic Form Outline demonstration node.
 *
 * Run against the disposable demonstration site only:
 *
 *   ddev exec dr php:script scripts/form-outline/seed-demo.php
 *
 * This file is a fixture generator, not module code. It is idempotent for the
 * demonstration title and only touches the form_outline_demo_article bundle.
 */

declare(strict_types=1);

use Drupal\Core\File\FileExists;
use Drupal\node\Entity\Node;
use Drupal\taxonomy\Entity\Term;

$bundle = 'form_outline_demo_article';
$title = 'Designing for everyone: a synthetic demonstration';
$image_path = __DIR__ . '/../../fixtures/form-outline/street.png';

if (!is_file($image_path)) {
  fwrite(STDERR, "Missing demonstration image: {$image_path}\n");
  exit(1);
}

$data = file_get_contents($image_path);
$file = \Drupal::service('file.repository')->writeData(
  $data,
  'public://form-outline-demo-street.png',
  FileExists::Replace,
);
if (!$file) {
  fwrite(STDERR, "Could not write the demonstration image.\n");
  exit(1);
}

$term_storage = \Drupal::entityTypeManager()->getStorage('taxonomy_term');
$term_ids = [];
foreach (['Accessibility', 'Content design', 'Drupal'] as $term_name) {
  $terms = $term_storage->loadByProperties([
    'name' => $term_name,
    'vid' => 'form_outline_demo_tags',
  ]);
  $term = $terms ? reset($terms) : Term::create([
    'vid' => 'form_outline_demo_tags',
    'name' => $term_name,
  ]);
  if ($term->isNew()) {
    $term->save();
  }
  $term_ids[] = $term->id();
}

$nids = \Drupal::entityQuery('node')
  ->accessCheck(FALSE)
  ->condition('type', $bundle)
  ->condition('title', $title)
  ->range(0, 1)
  ->execute();
$node = $nids ? Node::load(reset($nids)) : Node::create([
  'type' => $bundle,
  'title' => $title,
]);
$created = $node->isNew();

$node->set('body', [
  'value' => '<p>Long editing forms ask authors to hold a lot of context in working memory. This synthetic article exists to give the Form Outline module several core details sections and a realistic editing surface.</p><p>The image in this article is shared media. Its alternative text belongs to this occurrence, not to the media asset.</p><p>Use the form outline to move between Menu settings, URL alias, Revision information, Authoring information and Promotion options. The outline should open the right vertical tab and move focus to the section heading.</p>',
  'format' => 'basic_html',
]);
$node->set('field_form_outline_image', [
  'target_id' => $file->id(),
  'alt' => 'A protected cycling lane separated from motor traffic by a row of bollards, beside street trees and a marked pedestrian crossing.',
  'title' => 'Street scene with cycling infrastructure',
]);
$node->set('field_form_outline_tags', $term_ids);
$node->set('status', 1);
$node->set('promote', 1);
$node->set('sticky', 0);
if ($node->hasField('path')) {
  $node->set('path', ['alias' => '/form-outline-demo-article']);
}
$node->setRevisionLogMessage('Synthetic fixture for the Form Outline experiment.');
$node->save();

printf("%s node %d at /form-outline-demo-article\n", $created ? 'Created' : 'Updated', $node->id());
