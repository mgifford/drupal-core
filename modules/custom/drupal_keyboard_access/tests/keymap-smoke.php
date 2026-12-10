<?php

// Runs without Drupal, PHPUnit or Composer. Only exercises the pure resolver.
require __DIR__ . '/../src/Keymap.php';
use Drupal\drupal_keyboard_access\Keymap;
$count = 0;
function check($expected, $actual): void {
  global $count;
  if ($expected !== $actual) {
    throw new RuntimeException(var_export([$expected, $actual], TRUE));
  }
  $count++;
}
check('Control+Shift+K', Keymap::normalize('shift+ctrl+k'));
check('Meta+K', Keymap::normalize('cmd+k'));
foreach (['k', 'Shift+K', 'Control+Alt+K', 'Alt+Alt+K', 'Alt+K+X', 'Alt+?', 'Alt+', 'Alt+é'] as $bad) check(NULL, Keymap::normalize($bad));
$d = ['a' => 'Alt+K', 'b' => 'Alt+M', 'c' => NULL];
check('Alt+K', Keymap::resolve($d, [])['a']['binding']);
check(NULL, Keymap::resolve($d, ['a' => NULL])['a']['binding']);
check(NULL, Keymap::resolve($d, [], FALSE)['a']['binding']);
check('Alt+J', Keymap::resolve($d, ['a' => 'Alt+J'])['a']['binding']);
$r = Keymap::resolve($d, ['b' => 'Alt+K']);
check(NULL, $r['a']['binding']);
check(TRUE, $r['a']['conflict']);
check('Alt+K', $r['b']['binding']);
$r = Keymap::resolve($d, ['a' => 'Alt+J', 'b' => 'Alt+J']);
check(NULL, $r['a']['binding']);
check(NULL, $r['b']['binding']);
check(NULL, Keymap::resolve($d, ['a' => 'invalid'])['a']['binding']);
check(NULL, Keymap::resolve(['a' => 'Alt+K', 'b' => 'Alt+K'], [])['a']['binding']);
check('site', Keymap::resolve(['a' => 'Alt+K'], [], TRUE, ['a'])['a']['source']);
echo "$count resolver checks passed.\n";
