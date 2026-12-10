/**
 * Task: date.enter_and_correct.
 *
 * Target: Observatory date-picker laboratory. It tests the fixture and the
 * browser-native inputs. Native picker UI and assistive-technology output are
 * not observable here and remain manual evidence.
 */
import { expect, test } from '@playwright/test';
import {
  annotateTask,
  expectNoHorizontalOverflow,
  expectValidationAssociation,
  recordState,
  scanState,
  waitForDialog,
  waitForDocument,
  waitForIdleDom,
} from '../lib/a11y';

const TASK = 'date.enter_and_correct';
const PAGE = '/experiments/date-picker-lab/';

test.describe('Date picker laboratory', () => {
  test('enters, corrects and selects a date with the keyboard', async ({ page }, testInfo) => {
    await page.goto(PAGE);
    await waitForDocument(page);
    await waitForIdleDom(page);
    await annotateTask(testInfo, TASK, 'native_initial');
    await recordState(page, testInfo, TASK, 'native_initial', 'Date laboratory initial state');
    const initialScan = await scanState(page, testInfo, 'date-initial', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(initialScan.status);

    const native = page.locator('#native-date');
    await native.fill('1990-05-17');
    await page.getByRole('button', { name: 'Check native date' }).click();
    await expect(page.locator('#fixture-status, #lab-status').filter({ hasText: 'valid' })).toBeVisible();
    await annotateTask(testInfo, TASK, 'native_corrected');
    await recordState(page, testInfo, TASK, 'native_corrected', 'Native date valid');

    const schedule = page.locator('#schedule-date');
    await schedule.fill('2027-01-10T09:30');
    await page.getByRole('button', { name: 'Check schedule' }).click();
    await expect(page.locator('#schedule-error')).toBeHidden();

    const day = page.locator('#seg-day');
    await day.fill('31');
    await page.locator('#seg-month').fill('02');
    await page.locator('#seg-year').fill('2020');
    await page.getByRole('button', { name: 'Check segmented date' }).click();
    const segmentedError = page.locator('#segmented-error');
    await expect(segmentedError).toBeVisible();
    await expectValidationAssociation(day, segmentedError);
    await annotateTask(testInfo, TASK, 'segmented_error');
    await recordState(page, testInfo, TASK, 'segmented_error', 'Impossible segmented date error');
    await scanState(page, testInfo, 'date-error', { allowIncomplete: true });

    await day.fill('29');
    await page.locator('#seg-month').fill('02');
    await page.locator('#seg-year').fill('2024');
    await page.getByRole('button', { name: 'Check segmented date' }).click();
    await expect(segmentedError).toBeHidden();

    await page.getByRole('button', { name: 'Choose date' }).click();
    const dialog = await waitForDialog(page, 'Choose a course date');
    await annotateTask(testInfo, TASK, 'calendar_open');
    await recordState(page, testInfo, TASK, 'calendar_open', 'Calendar dialog open');
    await scanState(page, testInfo, 'date-calendar-open', { allowIncomplete: true });
    const focused = dialog.locator('.calendar-day:focus');
    await expect(focused).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    const next = dialog.locator('.calendar-day:focus');
    await expect(next).toHaveCount(1);
    const dateValue = await next.getAttribute('data-date');
    expect(dateValue).toMatch(/^2026-12-\d{2}$/);
    await page.keyboard.press('Enter');
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('#course-date')).toBeFocused();
    await expect(page.locator('#course-date')).toHaveValue(dateValue!);
    await annotateTask(testInfo, TASK, 'date_selected');
    await recordState(page, testInfo, TASK, 'date_selected', 'Date selected and focus returned');
    await page.getByRole('button', { name: 'Check course date' }).click();
    await expect(page.locator('#course-error')).toBeHidden();
    await expect(page.locator('#lab-status')).toContainText('valid');

    await page.getByRole('button', { name: 'Choose date' }).click();
    await waitForDialog(page, 'Choose a course date');
    await page.keyboard.press('Escape');
    await expect(page.locator('#calendar-dialog')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose date' })).toBeFocused();
    await expect(page.locator('#course-date')).toHaveValue(dateValue!);
    await annotateTask(testInfo, TASK, 'saved');
    await recordState(page, testInfo, TASK, 'saved', 'Date value preserved after Escape');
    const finalScan = await scanState(page, testInfo, 'date-final', { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(finalScan.status);
    await expectNoHorizontalOverflow(page);
  });
});
