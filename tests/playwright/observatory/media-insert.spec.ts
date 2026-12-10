/**
 * Task: media.insert_existing_image.
 *
 * Target: Observatory static fixture. This is not Drupal. It exercises the
 * complete task shape and the reusable accessibility assertions so the same
 * task can later be bound to a Drupal Media Library run.
 */
import { expect, test } from '@playwright/test';
import {
  annotateTask,
  expectFocused,
  expectModalFocusContained,
  expectValidationAssociation,
  expectVisibleFocus,
  recordState,
  scanState,
  waitForDialog,
  waitForDocument,
  waitForIdleDom,
} from '../lib/a11y';

const TASK = 'media.insert_existing_image';
const PAGE = '/experiments/observatory-fixtures/media-insert.html';

test.describe('Media insertion task fixture', () => {
  test('inserts an existing image and recovers from missing alt text', async ({ page }, testInfo) => {
    await page.goto(PAGE);
    await waitForDocument(page);
    await waitForIdleDom(page);
    await annotateTask(testInfo, TASK, 'editor_initial');
    await recordState(page, testInfo, TASK, 'editor_initial', 'Initial article form');
    const initialScan = await scanState(page, testInfo, 'media-initial', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(initialScan.status);

    const trigger = page.locator('#open-media');
    await trigger.focus();
    await expectVisibleFocus(trigger);
    await page.keyboard.press('Enter');
    const dialog = await waitForDialog(page, 'Media Library');
    await annotateTask(testInfo, TASK, 'media_library_open');
    await recordState(page, testInfo, TASK, 'media_library_open', 'Media Library open');
    await expectModalFocusContained(page, dialog, 5);
    await scanState(page, testInfo, 'media-library-open', { allowIncomplete: true });

    const street = dialog.getByRole('button', { name: /Street scene/ });
    await street.click();
    await expect(street).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('status')).toContainText('Street scene selected');
    await expect(dialog.getByRole('button', { name: 'Insert selected image' })).toBeEnabled();
    await annotateTask(testInfo, TASK, 'asset_selected');
    await recordState(page, testInfo, TASK, 'asset_selected', 'Existing asset selected');

    await dialog.getByRole('button', { name: 'Insert selected image' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.locator('#inserted-media')).toBeVisible();
    await expect(page.locator('#media-alt')).toBeFocused();
    await annotateTask(testInfo, TASK, 'image_inserted');
    await recordState(page, testInfo, TASK, 'image_inserted', 'Image inserted, alt field focused');

    await page.getByRole('button', { name: 'Save article (simulated)' }).click();
    const summary = page.locator('#error-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    const alt = page.locator('#media-alt');
    const altError = page.locator('#media-alt-error');
    await expectValidationAssociation(alt, altError);
    await expect(altError).toHaveText(/Alternative text is required/);
    await annotateTask(testInfo, TASK, 'alt_required_error');
    await recordState(page, testInfo, TASK, 'alt_required_error', 'Required alt error and focused summary');
    await scanState(page, testInfo, 'media-alt-error', { allowIncomplete: true });

    await alt.fill('A protected cycling lane separated from motor traffic by bollards.');
    await expect(altError).toBeHidden();
    await expect(page.locator('#article-title')).toHaveValue('Street trees and shade');
    await annotateTask(testInfo, TASK, 'alt_corrected');
    await recordState(page, testInfo, TASK, 'alt_corrected', 'Alt corrected with content preserved');

    await page.getByRole('button', { name: 'Save article (simulated)' }).click();
    await expect(page.locator('#fixture-status')).toContainText('Article saved (simulated)');
    await annotateTask(testInfo, TASK, 'article_saved');
    await recordState(page, testInfo, TASK, 'article_saved', 'Article saved');
    const finalScan = await scanState(page, testInfo, 'media-saved', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(finalScan.status);
  });

  test('cancel restores focus and preserves unsaved content', async ({ page }, testInfo) => {
    await page.goto(PAGE);
    await waitForDocument(page);
    await annotateTask(testInfo, TASK, 'editor_initial');
    await page.locator('#article-title').fill('Unsaved title');
    const trigger = page.locator('#open-media');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = await waitForDialog(page, 'Media Library');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.locator('#article-title')).toHaveValue('Unsaved title');
  });
});
