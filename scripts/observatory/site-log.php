<?php

/**
 * @file
 * Summarizes Drupal log entries of warning severity and above since a time.
 *
 * Run it from the Drupal root of a disposable installation, after the
 * suites, with the Unix time the suites started:
 *
 *   php .observatory/site-log.php <since>
 *
 * Output, one line of JSON. "available" is false when the Database Logging
 * (dblog) module is not installed. Identical messages are grouped and
 * listed errors first: at most 25 groups, and only as many as keep the line
 * under 6000 bytes, since the runner reads the last 8000 characters of the
 * command's output. "listed" says how many. Messages may hold paths inside
 * the container; the output stays on the machine that ran the scan
 * (owner decision D6). See docs/testing/RUN.md.
 */

declare(strict_types=1);

use Drupal\Core\DrupalKernel;
use Drupal\Core\Logger\RfcLogLevel;
use Drupal\Core\Site\Settings;
use Symfony\Component\HttpFoundation\Request;

if (PHP_SAPI !== 'cli') {
  exit(1);
}

$since = $argv[1] ?? '';
if (!ctype_digit($since)) {
  fwrite(STDERR, "Usage: php site-log.php <unix time>\n");
  exit(2);
}

$autoloader = require getcwd() . '/autoload.php';
DrupalKernel::bootEnvironment();
$kernel = new DrupalKernel('prod', $autoloader);
$kernel->setSitePath('sites/default');
Settings::initialize($kernel->getAppRoot(), $kernel->getSitePath(), $autoloader);
$kernel->boot();
$kernel->preHandle(Request::create('http://localhost/'));

$names = [
  RfcLogLevel::EMERGENCY => 'emergency',
  RfcLogLevel::ALERT => 'alert',
  RfcLogLevel::CRITICAL => 'critical',
  RfcLogLevel::ERROR => 'error',
  RfcLogLevel::WARNING => 'warning',
];
$result = ['available' => FALSE, 'since' => (int) $since, 'counts' => array_fill_keys(array_values($names), 0), 'entries' => []];

if (!\Drupal::moduleHandler()->moduleExists('dblog')) {
  print json_encode($result) . "\n";
  exit(0);
}
$result['available'] = TRUE;

$rows = \Drupal::database()->select('watchdog', 'w')
  ->fields('w', ['type', 'severity', 'message', 'variables', 'timestamp'])
  ->condition('timestamp', (int) $since, '>=')
  ->condition('severity', RfcLogLevel::WARNING, '<=')
  ->orderBy('wid')
  ->execute();

$groups = [];
foreach ($rows as $row) {
  $severity = $names[(int) $row->severity];
  $result['counts'][$severity]++;
  // Fill in the placeholders as the log viewer does, without markup.
  $variables = @unserialize((string) $row->variables, ['allowed_classes' => FALSE]);
  $text = (string) $row->message;
  if (is_array($variables)) {
    $text = strtr($text, array_map(static fn ($value) => is_scalar($value) ? (string) $value : '', $variables));
  }
  // Control characters (terminal escapes among them) become spaces.
  $text = mb_substr(trim(preg_replace('/[\s\p{Cc}]+/u', ' ', strip_tags(mb_scrub($text))) ?? ''), 0, 300);
  $key = $severity . "\0" . $row->type . "\0" . $text;
  $groups[$key] ??= ['severity' => $severity, 'level' => (int) $row->severity, 'type' => (string) $row->type, 'message' => $text, 'count' => 0, 'last' => 0];
  $groups[$key]['count']++;
  $groups[$key]['last'] = max($groups[$key]['last'], (int) $row->timestamp);
}

usort($groups, static fn ($a, $b) => [$a['level'], -$a['count']] <=> [$b['level'], -$b['count']]);
$result['groups'] = count($groups);
$result['listed'] = 0;
$flags = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE;
foreach (array_slice($groups, 0, 25) as $group) {
  unset($group['level']);
  $next = $result;
  $next['entries'][] = $group;
  $next['listed']++;
  if (strlen(json_encode($next, $flags)) > 6000) {
    break;
  }
  $result = $next;
}

print json_encode($result, $flags) . "\n";
