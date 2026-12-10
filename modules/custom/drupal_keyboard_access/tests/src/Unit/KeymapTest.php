<?php

namespace Drupal\Tests\drupal_keyboard_access\Unit;

use Drupal\drupal_keyboard_access\Keymap;
use Drupal\Tests\UnitTestCase;

/** Tests normalization and conservative conflict resolution. */
final class KeymapTest extends UnitTestCase {

  public function testNormalization(): void {
    $this->assertSame('Control+Shift+K', Keymap::normalize('shift+ctrl+k'));
    $this->assertSame('Meta+K', Keymap::normalize('cmd+k'));
    foreach (['k', 'Shift+K', 'Control+Alt+K', 'Alt+Alt+K', 'Alt+K+X', 'Alt+?', 'Alt+'] as $bad) {
      $this->assertNull(Keymap::normalize($bad));
    }
  }

  public function testResolution(): void {
    $defaults = ['a' => 'Alt+K', 'b' => 'Alt+M'];
    $resolved = Keymap::resolve($defaults, ['b' => 'Alt+K']);
    $this->assertNull($resolved['a']['binding']);
    $this->assertTrue($resolved['a']['conflict']);
    $this->assertSame('Alt+K', $resolved['b']['binding']);
    $this->assertNull(Keymap::resolve($defaults, ['a' => NULL])['a']['binding']);
    $this->assertNull(Keymap::resolve($defaults, [], FALSE)['a']['binding']);
    $resolved = Keymap::resolve($defaults, ['a' => 'Alt+M', 'b' => 'Alt+M']);
    $this->assertNull($resolved['a']['binding']);
    $this->assertNull($resolved['b']['binding']);
  }

  public function testSiteSourceAndGrammar(): void {
    $resolved = Keymap::resolve(['a' => 'Alt+K'], [], TRUE, ['a']);
    $this->assertSame('site', $resolved['a']['source']);
    $this->assertSame('Alt+K', $resolved['a']['binding']);
    $this->assertNull(Keymap::normalize('Control+Alt+K'));
    $this->assertNull(Keymap::normalize('Shift+K'));
    $this->assertSame('Control+Shift+J', Keymap::normalize('control+shift+j'));
  }

}
