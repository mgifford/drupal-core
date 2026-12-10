/**
 * Task: form.navigate_complex_form.
 *
 * Target: Observatory static Form Outline fixture. It asserts disclosure,
 * outline focus, content preservation and save. It does not claim Drupal
 * vertical-tab or Form API behaviour.
 */
import { expect, test } from '@playwright/test';
import {
  annotateTask,
  expectFocused,
  expectNoHorizontalOverflow,
  expectVisibleFocus,
  recordState,
  scanState,
  waitForDocument,
  waitForIdleDom,
} from '../lib/a11y';

const TASK = 'form.navigate_complex_form';
const PAGE = '/experiments/form-outline/';

test.describe('Complex form navigation task fixture', () => {
  test('uses the outline to complete a complex form', async ({ page }, testInfo) => {
    await page.goto(PAGE);
    await waitForDocument(page);
    await waitForIdleDom(page);
    await annotateTask(testInfo, TASK, 'editor_initial');
    await recordState(page, testInfo, TASK, 'editor_initial', 'Long form initial state');
    const initialScan = await scanState(page, testInfo, 'complex-form-initial', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(initialScan.status);

    const outline = page.getByRole('navigation', { name: 'Form outline' });
    await expect(outline).toBeVisible();
    const firstLink = outline.getByRole('link').first();
    await firstLink.focus();
    await expectVisibleFocus(firstLink);
    await page.keyboard.press('Enter');
    await expect(page.locator('#section-basics-heading')).toBeFocused();
    await annotateTask(testInfo, TASK, 'outline_used');
    await recordState(page, testInfo, TASK, 'outline_used', 'Outline moved focus to first section');

    await page.getByRole('button', { name: 'Collapse all sections' }).click();
    await expect(page.locator('details[data-outline-section][open]')).toHaveCount(0);
    const nested = outline.getByRole('link', { name: /Card: Keep your place/ });
    await nested.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#component-cards-1')).toHaveAttribute('open', '');
    await expect(page.locator('#component-card-2')).toHaveAttribute('open', '');
    await expect(page.locator('#component-card-2 > summary')).toBeFocused();
    await annotateTask(testInfo, TASK, 'section_open');
    await recordState(page, testInfo, TASK, 'section_open', 'Nested collapsed section opened by outline');

    const title = page.locator('#title');
    const originalTitle = await title.inputValue();
    await title.fill('Designing for everyone: updated');
    await outline.getByRole('link', { name: /Tags/ }).click();
    await expect(page.locator('#tags-fieldset')).toBeVisible();
    await page.getByLabel('Accessibility').check();
    await expect(outline.getByRole('link', { name: /Tags/ })).toHaveAttribute('aria-current', 'location');
    await annotateTask(testInfo, TASK, 'errors_present');
    await scanState(page, testInfo, 'complex-form-after-navigation', { allowIncomplete: true });

    await page.getByRole('button', { name: 'Save (simulated)' }).click();
    await expect(page.locator('#demo-status')).toContainText('Saved (simulated)');
    await expect(page.locator('#error-summary')).toBeHidden();
    await expect(title).toHaveValue('Designing for everyone: updated');
    await expectNoHorizontalOverflow(page);
    await annotateTask(testInfo, TASK, 'saved');
    await recordState(page, testInfo, TASK, 'saved', 'Long form saved after outline navigation');
    const finalScan = await scanState(page, testInfo, 'complex-form-saved', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(finalScan.status);
    expect(originalTitle).not.toBe('');
  });
});
