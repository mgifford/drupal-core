/**
 * Form Outline checks against a real Drupal installation.
 *
 * These tests are opt-in because they need the form_outline_demo recipe
 * applied to a disposable Drupal site. The static and module fixture tests
 * run without a site.
 *
 * Required environment:
 *   FORM_OUTLINE_DRUPAL=1
 *   DRUPAL_BASE_URL=https://drupal-core.ddev.site
 *   DRUPAL_TEST_USER / DRUPAL_TEST_PASS
 */
import { expect, test } from '@playwright/test';

const ENABLED = process.env.FORM_OUTLINE_DRUPAL === '1';
const BASE_URL = process.env.DRUPAL_BASE_URL ?? 'https://drupal-core.ddev.site';
const USER = process.env.DRUPAL_TEST_USER;
const PASS = process.env.DRUPAL_TEST_PASS;

test.describe('Form outline on Drupal', () => {
  test.skip(!ENABLED, 'Set FORM_OUTLINE_DRUPAL=1 after applying the form_outline_demo recipe.');
  test.use({ baseURL: BASE_URL });

  test.beforeEach(async ({ page }) => {
    test.skip(!USER || !PASS, 'DRUPAL_TEST_USER and DRUPAL_TEST_PASS are required.');
    await page.goto('/user/login');
    await page.getByLabel('Username').fill(USER!);
    await page.getByLabel('Password', { exact: true }).fill(PASS!);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).not.toHaveURL(/\/user\/login/);
  });

  test('Drupal form outline lists core details sections', async ({ page }) => {
    await page.goto('/node/add/form_outline_demo_article');
    const nav = page.getByRole('navigation', { name: 'Form outline' });
    await expect(nav).toBeVisible();
    const links = nav.getByRole('link');
    expect(await links.count()).toBeGreaterThanOrEqual(3);
    await expect(nav.getByRole('link', { name: /Revision information/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: /URL alias/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: /Authoring information/ })).toBeVisible();
  });

  test('Drupal form outline moves focus to a meta section', async ({ page }) => {
    await page.goto('/node/add/form_outline_demo_article');
    const nav = page.getByRole('navigation', { name: 'Form outline' });
    const link = nav.getByRole('link', { name: /Revision information/ });
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^#form-outline-/);
    const targetId = href!.slice(1);
    await link.click();
    const target = page.locator(`[id="${targetId}"]`);
    await expect(target).toBeFocused();
    await expect(target).toHaveAttribute('tabindex', '-1');
  });

  test('Drupal form outline opens a collapsed section and moves focus', async ({ page }) => {
    await page.goto('/node/add/form_outline_demo_article');
    const nav = page.getByRole('navigation', { name: 'Form outline' });
    const link = nav.getByRole('link', { name: /URL alias/ });
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^#form-outline-/);
    const targetId = href!.slice(1);
    await link.click();
    const target = page.locator(`[id="${targetId}"]`);
    await expect(target).toHaveAttribute('open', '');
    await expect(target.locator(':scope > summary')).toBeFocused();
  });
});
