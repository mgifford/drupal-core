/**
 * Representative display-preference checkpoints for the date-picker lab.
 * Viewport/emulation is not a substitute for real browser zoom, platform
 * magnification or assistive-technology testing.
 */
import { expect, test } from '@playwright/test';
import { applyDisplayProfile, expectNoHorizontalOverflow, recordState, scanState, waitForDocument, type DisplayProfileId } from '../lib/a11y';

const PAGE = '/experiments/date-picker-lab/';
const TASK = 'date.enter_and_correct';
const PROFILES: DisplayProfileId[] = ['light', 'dark', 'forced-colors', 'narrow', 'rtl', 'text-spacing'];

for (const profile of PROFILES) {
  test(`date lab survives ${profile} display configuration`, async ({ page }, testInfo) => {
    await page.goto(PAGE);
    await waitForDocument(page);
    await applyDisplayProfile(page, profile);
    await page.waitForTimeout(50);
    await recordState(page, testInfo, TASK, `native_initial_${profile}`, `Date lab: ${profile}`);
    await expectNoHorizontalOverflow(page);
    const result = await scanState(page, testInfo, `date-${profile}`, { allowIncomplete: true });
    expect(['NO_VIOLATIONS', 'INCOMPLETE']).toContain(result.status);
    await expect(page.locator('#native-date')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose date' })).toBeVisible();
  });
}
