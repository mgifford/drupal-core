<?php

namespace Drupal\Tests\drupal_keyboard_access\Functional;

use Drupal\Tests\BrowserTestBase;

/**
 * Tests permission gating, user isolation, site defaults and portability.
 */
final class PreferencesTest extends BrowserTestBase {

  protected static $modules = ['drupal_keyboard_access'];

  protected $defaultTheme = 'stark';

  public function testPersonalPreferences(): void {
    $first = $this->drupalCreateUser(['use experimental keyboard access']);
    $second = $this->drupalCreateUser(['use experimental keyboard access']);
    $this->drupalGet('admin/keyboard-access/preferences');
    $this->assertSession()->statusCodeEquals(403);
    $this->drupalLogin($first);
    $this->drupalGet('admin/keyboard-access/preferences');
    $this->assertSession()->statusCodeEquals(200);
    $this->assertSession()->pageTextContains('Portable keymap');
    $this->submitForm([
      'commands[navigation.command_palette][mode]' => 'custom',
      'commands[navigation.command_palette][binding]' => 'Control+Shift+J',
      'commands[help.shortcuts][mode]' => 'off',
    ], 'Save preferences');
    $saved = $this->container->get('user.data')->get('drupal_keyboard_access', $first->id(), 'keymap');
    $this->assertSame(1, $saved['schema_version']);
    $this->assertSame('Control+Shift+J', $saved['overrides']['navigation.command_palette']);
    $this->assertArrayHasKey('help.shortcuts', $saved['overrides']);
    $this->assertNull($saved['overrides']['help.shortcuts']);
    $this->assertNull($this->container->get('user.data')->get('drupal_keyboard_access', $second->id(), 'keymap'));
    $this->submitForm([
      'commands[help.shortcuts][mode]' => 'custom',
      'commands[help.shortcuts][binding]' => 'Control+Shift+J',
    ], 'Save preferences');
    $this->assertSession()->pageTextContains('assigned to more than one command');
    $this->submitForm([], 'Restore defaults');
    $this->assertNull($this->container->get('user.data')->get('drupal_keyboard_access', $first->id(), 'keymap'));
  }

  public function testSiteDefaultsDocumentationAndImport(): void {
    $admin = $this->drupalCreateUser([
      'use experimental keyboard access',
      'administer keyboard access',
    ]);
    $this->drupalLogin($admin);
    $this->drupalGet('admin/config/user-interface/keyboard-access');
    $this->assertSession()->statusCodeEquals(200);
    $this->submitForm([
      'site_overrides' => '{"help.shortcuts":"Alt+Shift+V","form.outline_toggle":null}',
    ], 'Save configuration');
    $this->assertSame('Alt+Shift+V', $this->config('drupal_keyboard_access.settings')->get('site_overrides')['help.shortcuts']);

    $this->drupalGet('admin/keyboard-access/preferences');
    $this->assertSession()->pageTextContains('Site default: Alt+Shift+V');
    $this->drupalGet('admin/keyboard-access/documentation');
    $this->assertSession()->statusCodeEquals(200);
    $this->assertSession()->pageTextContains('Effective keyboard shortcuts');

    $this->drupalGet('admin/keyboard-access/preferences');
    $this->submitForm([
      'transfer[import]' => '{"schema_version":1,"enabled":true,"overrides":{"navigation.command_palette":"Alt+Shift+J","unknown.command":"Alt+Shift+Q"}}',
    ], 'Import keymap');
    $saved = $this->container->get('user.data')->get('drupal_keyboard_access', $admin->id(), 'keymap');
    $this->assertSame('Alt+Shift+J', $saved['overrides']['navigation.command_palette']);
    $this->assertSame('Alt+Shift+Q', $saved['overrides']['unknown.command']);

    $this->drupalGet('admin/keyboard-access/preferences');
    $this->submitForm([
      'transfer[import]' => '{"schema_version":1,"enabled":true,"overrides":{"navigation.command_palette":"K"}}',
    ], 'Import keymap');
    $this->assertSession()->pageTextContains('invalid binding');
  }

  public function testSiteDefaultsPermission(): void {
    $user = $this->drupalCreateUser(['use experimental keyboard access']);
    $this->drupalLogin($user);
    $this->drupalGet('admin/config/user-interface/keyboard-access');
    $this->assertSession()->statusCodeEquals(403);
  }

  public function testPanelPermissionAndUserIsolation(): void {
    $first = $this->drupalCreateUser([
      'use experimental keyboard access',
      'access administration pages',
    ]);
    $second = $this->drupalCreateUser([
      'use experimental keyboard access',
      'access administration pages',
    ]);
    $without = $this->drupalCreateUser(['access administration pages']);

    $this->drupalLogin($first);
    $this->drupalGet('admin');
    $this->assertSession()->responseContains('data-dka');
    $this->drupalGet('admin/keyboard-access/preferences');
    $this->submitForm([
      'commands[navigation.command_palette][mode]' => 'custom',
      'commands[navigation.command_palette][binding]' => 'Alt+Shift+J',
    ], 'Save preferences');
    $this->drupalGet('admin');
    $this->assertSession()->responseContains('data-dka-binding="Alt+Shift+J"');

    $this->drupalLogout();
    $this->drupalLogin($second);
    $this->drupalGet('admin');
    $this->assertSession()->responseContains('data-dka-binding="Alt+Shift+K"');
    $this->assertSession()->responseNotContains('data-dka-binding="Alt+Shift+J"');

    $this->drupalLogout();
    $this->drupalLogin($without);
    $this->drupalGet('admin');
    $this->assertSession()->responseNotContains('data-dka');
  }

}
