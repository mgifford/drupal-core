<?php

/**
 * @file
 * Imports one Observatory results model into the results site.
 *
 * `node scripts/drupal-test.mjs publish` copies this script to .observatory/
 * of the results site and runs it there, from the Drupal root, once per run:
 *
 *   php .observatory/import-results.php .observatory/import/<run-id>.json
 *
 * It creates or updates the Observatory run node of that run, replaces the
 * run's page and finding nodes, and creates axe rule terms as needed. The
 * model already leaves out snippets, selectors and the test account
 * (scripts/lib/results-model.mjs). Prints one line of JSON.
 */

declare(strict_types=1);

use Drupal\Component\Utility\Html;
use Drupal\Core\DrupalKernel;
use Drupal\Core\Site\Settings;
use Drupal\node\Entity\Node;
use Drupal\taxonomy\Entity\Term;
use Symfony\Component\HttpFoundation\Request;

if (PHP_SAPI !== 'cli') {
  exit(1);
}

$fail = function (string $message, int $code = 2): never {
  fwrite(STDERR, $message . PHP_EOL);
  exit($code);
};

$root = getcwd();
$file = realpath($argv[1] ?? '');
if ($file === FALSE || !str_starts_with($file, $root . '/.observatory/import/') || !str_ends_with($file, '.json')) {
  $fail('Give a model file under .observatory/import/ of this site.');
}
try {
  $model = json_decode((string) file_get_contents($file), TRUE, 64, JSON_THROW_ON_ERROR);
}
catch (\JsonException $e) {
  $fail('The model is not valid JSON: ' . $e->getMessage());
}
$run_id = $model['run_id'] ?? '';
if (($model['model_version'] ?? NULL) !== 1 || !is_string($run_id) || !preg_match('/^run-[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}$/', $run_id)) {
  $fail('Not a version 1 results model with a run id.');
}

$autoloader = require $root . '/autoload.php';
DrupalKernel::bootEnvironment();
$kernel = new DrupalKernel('prod', $autoloader);
$kernel->setSitePath('sites/default');
Settings::initialize($kernel->getAppRoot(), $kernel->getSitePath(), $autoloader);
$kernel->boot();
$kernel->preHandle(Request::create('http://localhost/'));

$nodes = \Drupal::entityTypeManager()->getStorage('node');
$terms = \Drupal::entityTypeManager()->getStorage('taxonomy_term');

$int = fn($v): ?int => is_numeric($v) ? (int) round((float) $v) : NULL;
$float = fn($v): ?float => is_numeric($v) ? (float) $v : NULL;
$str = fn($v, int $max = 255): ?string => is_scalar($v) && $v !== '' ? mb_substr((string) $v, 0, $max) : NULL;
$e = fn($v): string => Html::escape((string) ($v ?? 'n/a'));
// Datetime fields store UTC as Y-m-d\TH:i:s.
$utc = function ($iso): ?string {
  if (!is_string($iso) || ($t = strtotime($iso)) === FALSE) {
    return NULL;
  }
  return gmdate('Y-m-d\TH:i:s', $t);
};
$shown = fn($iso): string => is_string($iso) && ($t = strtotime($iso)) !== FALSE ? gmdate('Y-m-d H:i:s', $t) . ' UTC' : 'unknown time';
$https = fn($v): ?string => is_string($v) && preg_match('#^https?://#', $v) ? $v : NULL;
$list = fn(array $items): string => $items ? '<ul><li>' . implode('</li><li>', $items) . '</li></ul>' : '<p>None.</p>';

$find_run = function (string $id) use ($nodes): ?Node {
  $ids = $nodes->getQuery()->accessCheck(FALSE)
    ->condition('type', 'observatory_run')
    ->condition('field_obs_run_id', $id)
    ->range(0, 1)
    ->execute();
  return $ids ? $nodes->load(reset($ids)) : NULL;
};

// The run.
$suites = $model['suites'] ?? [];
$totals = $suites['crawl']['totals'] ?? [];
$comparison = $model['comparison'] ?? NULL;
$previous = is_array($comparison) && is_string($comparison['previous_run_id'] ?? NULL) ? $find_run($comparison['previous_run_id']) : NULL;

// The summary: what a reader wants first, as basic_html.
$summary = [];
$summary[] = '<h2>Results</h2>' . $list([
  'Smoke tests: ' . $e($suites['smoke']['status'] ?? 'not run'),
  'Evidence: ' . $e($suites['evidence']['status'] ?? 'not run') . ', Lighthouse ' . $e($suites['evidence']['lighthouse'] ?? 'not run'),
  'Axe crawl: ' . $e($suites['crawl']['status'] ?? 'not run') . ($totals ? ', ' . $e($totals['scanned'] ?? NULL) . ' of ' . $e($totals['planned'] ?? NULL) . ' pages, ' . $e($totals['violations'] ?? NULL) . ' violations, ' . $e($totals['new'] ?? NULL) . ' not in the baseline' : ''),
  'Drupal log: ' . (($model['log']['available'] ?? FALSE) ? $e($model['log']['errors'] ?? NULL) . ' errors, ' . $e($model['log']['warnings'] ?? NULL) . ' warnings' : 'not read'),
]);
if (is_array($comparison)) {
  $items = [];
  foreach ($comparison['suites'] ?? [] as $s) {
    $items[] = $e($s['name'] ?? '') . ': ' . $e($s['before'] ?? 'not run') . ' to ' . $e($s['now'] ?? 'not run');
  }
  foreach ($comparison['smoke']['new_failures'] ?? [] as $t) {
    $items[] = 'Smoke test now failing: ' . $e($t);
  }
  foreach (['crawl' => 'Crawl', 'evidence' => 'Evidence'] as $key => $label) {
    $f = $comparison['findings'][$key] ?? NULL;
    if (!is_array($f)) {
      $items[] = $label . ' findings: not compared';
    }
    elseif (empty($f['comparable'])) {
      $items[] = $label . ' findings: not compared, the runs differ in ' . $e(implode(', ', array_map(fn($d) => (string) ($d['field'] ?? ''), $f['differences'] ?? [])));
    }
    else {
      $items[] = $label . ' findings: ' . count($f['new'] ?? []) . ' new groups, ' . count($f['resolved'] ?? []) . ' resolved';
    }
  }
  foreach ($comparison['metrics'] ?? [] as $m) {
    $items[] = '<code>' . $e($m['name'] ?? '') . '</code> on ' . $e($m['page'] ?? '') . ': ' . $e($m['before'] ?? NULL) . ' to ' . $e($m['now'] ?? NULL) . (isset($m['change']) ? ' (' . $e($m['change']) . '%)' : '');
  }
  foreach ($comparison['log']['new_messages'] ?? [] as $l) {
    $items[] = 'New log ' . $e($l['severity'] ?? '') . ': ' . $e($l['message'] ?? '');
  }
  foreach ($comparison['notes'] ?? [] as $n) {
    $items[] = 'Note: ' . $e($n);
  }
  $summary[] = '<h2>Since the previous run</h2>' . $list($items);
}
else {
  $summary[] = '<h2>Since the previous run</h2><p>Not compared: no earlier comparable run.</p>';
}
$upstream = $model['upstream'] ?? NULL;
if (is_array($upstream)) {
  $summary[] = '<h2>Upstream changes</h2>' . $list(array_map(fn($u) => '<code>' . $e(substr((string) ($u['commit'] ?? ''), 0, 12)) . '</code> ' . $e($u['subject'] ?? ''), $upstream['commits'] ?? []));
}
if (!empty($model['notes'])) {
  $summary[] = '<h2>Notes</h2>' . $list(array_map($e, $model['notes']));
}

$run = $find_run($run_id) ?? Node::create(['type' => 'observatory_run', 'uid' => 1]);
$run->setTitle(mb_substr('Run ' . $shown($model['started_at'] ?? NULL) . ': ' . ($model['status'] ?? 'unknown'), 0, 255));
$run->setPublished();
$values = [
  'field_obs_run_id' => $run_id,
  'field_obs_status' => $str($model['status'] ?? NULL, 64),
  'field_obs_exit_code' => $int($model['exit_code'] ?? NULL),
  'field_obs_started' => $utc($model['started_at'] ?? NULL),
  'field_obs_duration' => isset($model['duration_ms']) ? $int($model['duration_ms'] / 1000) : NULL,
  'field_obs_commit' => $str($model['source']['commit'] ?? NULL, 64),
  'field_obs_commit_url' => ($u = $https($model['source']['commit_url'] ?? NULL))
    ? ['uri' => $u, 'title' => substr((string) $model['source']['commit'], 0, 12)]
    : NULL,
  'field_obs_upstream_commits' => $int($upstream['commit_count'] ?? NULL),
  'field_obs_smoke_passed' => $int($suites['smoke']['counts']['passed'] ?? NULL),
  'field_obs_smoke_failed' => $int($suites['smoke']['counts']['failed'] ?? NULL),
  'field_obs_pages_scanned' => $int($totals['scanned'] ?? NULL),
  'field_obs_violations' => $int($totals['violations'] ?? NULL),
  'field_obs_not_in_baseline' => $int($totals['new'] ?? NULL),
  'field_obs_lighthouse' => $str($suites['evidence']['lighthouse'] ?? NULL, 64),
  'field_obs_log_errors' => $int($model['log']['errors'] ?? NULL),
  'field_obs_log_warnings' => $int($model['log']['warnings'] ?? NULL),
  'field_obs_metric_changes' => is_array($comparison) ? count($comparison['metrics'] ?? []) : NULL,
  'field_obs_previous_run' => $previous && $previous->id() !== $run->id() ? ['target_id' => $previous->id()] : NULL,
  'field_obs_summary' => ['value' => implode("\n", $summary), 'format' => 'basic_html'],
];
foreach ($values as $field => $value) {
  $run->set($field, $value);
}
$run->save();

// Replace the run's pages and findings: the model is the source of truth.
$old = $nodes->getQuery()->accessCheck(FALSE)
  ->condition('type', ['observatory_page', 'observatory_finding'], 'IN')
  ->condition('field_obs_run', $run->id())
  ->execute();
if ($old) {
  $nodes->delete($nodes->loadMultiple($old));
}

$lighthouse = [];
foreach ($model['lighthouse'] ?? [] as $l) {
  if (is_string($l['page_path'] ?? NULL) && ($l['preset'] ?? 'desktop') === 'desktop') {
    $lighthouse[$l['page_path']] = $l['metrics'] ?? [];
  }
}
$metric = fn(array $m, string $name) => $m[$name]['value'] ?? NULL;

$pages = [];
$page_paths = array_map(fn($p) => $p['path'] ?? NULL, $model['pages'] ?? []);
foreach (array_keys($lighthouse) as $path) {
  if (!in_array($path, $page_paths, TRUE)) {
    $model['pages'][] = ['path' => $path, 'name' => NULL, 'status' => 'lighthouse only'];
  }
}
foreach ($model['pages'] ?? [] as $p) {
  $path = $str($p['path'] ?? NULL);
  if ($path === NULL) {
    continue;
  }
  $lh = $lighthouse[$path] ?? [];
  $page = Node::create([
    'type' => 'observatory_page',
    'uid' => 1,
    'status' => 1,
    'title' => mb_substr(($p['name'] ?? $path) . ' (' . $path . '), ' . $shown($model['started_at'] ?? NULL), 0, 255),
    'field_obs_run' => ['target_id' => $run->id()],
    'field_obs_path' => $path,
    'field_obs_scan_status' => $str($p['status'] ?? NULL, 64),
    'field_obs_http_status' => $int($p['http_status'] ?? NULL),
    'field_obs_violations' => $int($p['violations'] ?? NULL),
    'field_obs_not_in_baseline' => $int($p['new'] ?? NULL),
    'field_obs_needs_review' => $int($p['needs_review_elements'] ?? NULL),
    'field_obs_requests' => $int($p['requests'] ?? NULL),
    'field_obs_transfer_bytes' => $int($p['transfer_bytes'] ?? NULL),
    'field_obs_co2e' => $float($p['co2e_grams'] ?? NULL),
    'field_obs_lh_fcp' => $int($metric($lh, 'first_contentful_paint')),
    'field_obs_lh_lcp' => $int($metric($lh, 'largest_contentful_paint')),
    'field_obs_lh_tbt' => $int($metric($lh, 'total_blocking_time')),
    'field_obs_lh_speed_index' => $int($metric($lh, 'speed_index')),
    'field_obs_lh_cls' => $float($metric($lh, 'cumulative_layout_shift')),
  ]);
  $page->save();
  $pages[$path] = $page;
}

$rule_terms = [];
$rules_created = 0;
$rule_term = function (array $f) use (&$rule_terms, &$rules_created, $terms, $str, $https): ?Term {
  $name = $str($f['rule_id'] ?? NULL, 128);
  if ($name === NULL) {
    return NULL;
  }
  if (!isset($rule_terms[$name])) {
    $ids = $terms->getQuery()->accessCheck(FALSE)->condition('vid', 'observatory_axe_rule')->condition('name', $name)->range(0, 1)->execute();
    $term = $ids ? $terms->load(reset($ids)) : NULL;
    if (!$term) {
      $term = Term::create(['vid' => 'observatory_axe_rule', 'name' => $name]);
      $rules_created++;
    }
    if (($url = $https($f['rule_url'] ?? NULL)) !== NULL) {
      $term->set('field_obs_rule_url', ['uri' => $url, 'title' => $name]);
    }
    if (is_string($f['message'] ?? NULL)) {
      $term->setDescription($f['message']);
      $term->setFormat('plain_text');
    }
    $term->save();
    $rule_terms[$name] = $term;
  }
  return $rule_terms[$name];
};

$findings = 0;
foreach ($model['findings'] ?? [] as $f) {
  $term = $rule_term($f);
  if (!$term) {
    continue;
  }
  $path = $str($f['page_path'] ?? NULL);
  $new = $f['new_since_previous'] ?? NULL;
  $finding = Node::create([
    'type' => 'observatory_finding',
    'uid' => 1,
    'status' => 1,
    'title' => mb_substr($term->getName() . ' (' . ($f['result'] ?? 'unknown') . ') on ' . ($path ?? $f['scenario_id'] ?? 'unknown page') . ', ' . $shown($model['started_at'] ?? NULL), 0, 255),
    'field_obs_run' => ['target_id' => $run->id()],
    'field_obs_page' => $path !== NULL && isset($pages[$path]) ? ['target_id' => $pages[$path]->id()] : NULL,
    'field_obs_path' => $path,
    'field_obs_rule' => ['target_id' => $term->id()],
    'field_obs_result' => $str($f['result'] ?? NULL, 64),
    'field_obs_impact' => $str($f['impact'] ?? NULL, 64),
    'field_obs_wcag' => array_values(array_filter(array_map(fn($w) => $str($w, 32), $f['wcag'] ?? []))),
    'field_obs_elements' => $int($f['elements'] ?? NULL),
    'field_obs_new' => $new === NULL ? 'not compared' : ($new ? 'yes' : 'no'),
    'field_obs_suite' => $str($f['suite'] ?? NULL, 64),
  ]);
  $finding->save();
  $findings++;
}

echo json_encode([
  'run_id' => $run_id,
  'run_nid' => (int) $run->id(),
  'pages' => count($pages),
  'findings' => $findings,
  'rules_created' => $rules_created,
]) . PHP_EOL;
