/**
 * Task: form.recover_from_validation_error.
 *
 * Target: Observatory static Form Outline fixture. This exercises the task
 * shape; it is not a Drupal Form API result. An opt-in Drupal binding is
 * separate and remains NOT_RUN without a site.
 */
import { expect, test } from '@playwright/test';
import {
  annotateTask,
  expectFocused,
  expectValidationAssociation,
  expectVisibleFocus,
  recordState,
  scanState,
  waitForDocument,
  waitForIdleDom,
} from '../lib/a11y';

const TASK = 'form.recover_from_validation_error';
const PAGE = '/experiments/form-outline/';

test.describe('Validation recovery task fixture', () => {
  test('recovers from a required-field error without losing content', async ({ page }, testInfo) => {
    await page.goto(PAGE);
    await waitForDocument(page);
    await waitForIdleDom(page);
    await annotateTask(testInfo, TASK, 'editor_initial');
    await recordState(page, testInfo, TASK, 'editor_initial', 'Complex form before errors');
    const initialScan = await scanState(page, testInfo, 'validation-initial', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(initialScan.status);

    const title = page.locator('#title');
    const originalTitle = await title.inputValue();
    await page.getByRole('button', { name: 'Simulate validation errors' }).click();
    const summary = page.locator('#error-summary');
    await expect(summary).toBeVisible();
    await annotateTask(testInfo, TASK, 'error_triggered');
    await recordState(page, testInfo, TASK, 'error_triggered', 'Validation errors present');
    await scanState(page, testInfo, 'validation-errors', { allowIncomplete: true });

    const save = page.getByRole('button', { name: 'Save (simulated)' });
    await save.focus();
    await page.keyboard.press('Enter');
    await expect(summary).toBeFocused();
    await expect(summary.getByRole('listitem')).toHaveCount(4);
    await annotateTask(testInfo, TASK, 'error_summary_visible');
    await recordState(page, testInfo, TASK, 'error_summary_visible', 'Error summary focused after save');
    await expectVisibleFocus(summary);

    const alt = page.locator('#alt-text');
    const altError = page.locator('#alt-text-error');
    await summary.getByRole('link', { name: /Alternative text/ }).click();
    await expect(alt).toBeFocused();
    await expectValidationAssociation(alt, altError);
    await alt.fill('A protected cycling lane separated from motor traffic by bollards.');
    await expect(altError).toBeHidden();
    await expect(title).toHaveValue(originalTitle);
    await annotateTask(testInfo, TASK, 'field_corrected');
    await recordState(page, testInfo, TASK, 'field_corrected', 'Alt corrected; title preserved');

    await summary.getByRole('link', { name: /Tags/ }).click();
    await page.getByLabel('Accessibility').check();
    await summary.getByRole('link', { name: /Menu link title/ }).click();
    await page.locator('#provide-menu-link').check();
    await page.locator('#menu-title').fill('Designing for everyone');
    await summary.getByRole('link', { name: /URL alias/ }).click();
    await page.locator('#url-alias').fill('guides/designing-for-everyone');
    await expect(summary).toBeHidden();

    await page.getByRole('button', { name: 'Save (simulated)' }).click();
    await expect(page.locator('#demo-status')).toContainText('Saved (simulated)');
    await annotateTask(testInfo, TASK, 'saved');
    await recordState(page, testInfo, TASK, 'saved', 'Saved after correction');
    const finalScan = await scanState(page, testInfo, 'validation-saved', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(finalScan.status);
  });
});
