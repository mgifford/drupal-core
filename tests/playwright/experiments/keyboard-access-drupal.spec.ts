/**
 * Keyboard Access checks against a real disposable Drupal installation.
 *
 * Opt-in. Requires the module enabled and a user with:
 *   use experimental keyboard access
 *   access administration pages
 *
 * Environment:
 *   KEYBOARD_ACCESS_DRUPAL=1
 *   DRUPAL_BASE_URL=https://drupal-core.ddev.site
 *   DRUPAL_TEST_USER / DRUPAL_TEST_PASS
 */
import { expect, test } from '@playwright/test';

const ENABLED = process.env.KEYBOARD_ACCESS_DRUPAL === '1';
const BASE_URL = process.env.DRUPAL_BASE_URL ?? 'https://drupal-core.ddev.site';
const USER = process.env.DRUPAL_TEST_USER;
const PASS = process.env.DRUPAL_TEST_PASS;

test.describe('Drupal keyboard access module', () => {
  test.skip(!ENABLED, 'Set KEYBOARD_ACCESS_DRUPAL=1 after enabling drupal_keyboard_access on a disposable site.');
  test.use({ baseURL: BASE_URL });

  test.beforeEach(async ({ page }) => {
    test.skip(!USER || !PASS, 'DRUPAL_TEST_USER and DRUPAL_TEST_PASS are required.');
    await page.goto('/user/login');
    await page.getByLabel('Username').fill(USER!);
    await page.getByLabel('Password', { exact: true }).fill(PASS!);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).not.toHaveURL(/\/user\/login/);
  });

  test('panel, palette and documentation are available on an admin route', async ({ page }) => {
    await page.goto('/admin');
    const panel = page.locator('[data-dka]');
    await expect(panel).toBeVisible();
    const palette = panel.locator('[data-dka-open="palette"]');
    await expect(palette).toBeVisible();
    await palette.click();
    const dialog = page.locator('[data-dka-dialog]');
    await expect(dialog).toHaveJSProperty('open', true);
    await page.locator('[data-dka-search]').fill('first');
    await expect(page.locator('[data-dka-command="form.first_error"]')).toBeVisible();
    await page.locator('[data-dka-close]').click();

    await page.goto('/admin/keyboard-access/documentation');
    await expect(page.getByRole('table', { name: 'Effective keyboard shortcuts' })).toBeVisible();
  });

  test('personal binding survives navigation and runs on an admin route', async ({ page }) => {
    await page.goto('/admin/keyboard-access/preferences');
    await page.locator('[name="commands[navigation.command_palette][mode]"]').selectOption('custom');
    await page.locator('[name="commands[navigation.command_palette][binding]"]').fill('Alt+Shift+J');
    await page.getByRole('button', { name: 'Save preferences' }).click();
    await expect(page.getByText('Keyboard preferences saved.')).toBeVisible();

    await page.goto('/admin');
    await page.locator('body').click();
    await page.keyboard.press('Alt+Shift+J');
    await expect(page.locator('[data-dka-dialog]')).toHaveJSProperty('open', true);
  });
});
