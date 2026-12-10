/**
 * Executable checks for the static Form Outline experiment.
 *
 * These tests use the published HTML, CSS and JavaScript under
 * reports/experiments/form-outline/ and a local static server. They need no
 * Drupal site and make no external requests.
 *
 * Scenario names match docs/testing/experiments/form-outline.feature.
 */
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PAGE = '/experiments/form-outline/';
const AXE = path.resolve(__dirname, '../../../node_modules/axe-core/axe.min.js');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];

type AxeViolation = {
  id: string;
  impact: string | null;
  help: string;
  nodes: Array<{ target: string[] }>;
};

async function scan(page: Page): Promise<AxeViolation[]> {
  if (!fs.existsSync(AXE)) {
    throw new Error(`axe-core was not found at ${AXE}`);
  }
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async (tags) => {
    // @ts-expect-error axe is injected at runtime.
    const result = await window.axe.run(document, {
      runOnly: { type: 'tag', values: tags },
    });
    return result.violations as AxeViolation[];
  }, AXE_TAGS);
}

async function open(page: Page): Promise<void> {
  await page.goto(PAGE);
  await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeVisible();
}

test.describe('Form outline', () => {
  test('Outline lists explicit sections and marks the current section', async ({ page }) => {
    await open(page);
    const nav = page.getByRole('navigation', { name: 'Form outline' });
    const links = nav.getByRole('link');
    await expect(links).toHaveCount(14);
    await expect(links.first()).toHaveAttribute('href', '#section-basics');
    await expect(links.first()).toContainText('Title and summary');
    await expect(page.locator('#outline-list a[aria-current="location"]')).toHaveCount(1);
    await expect(page.locator('#outline-list a[aria-current="location"]')).toHaveAttribute(
      'data-section-id',
      'section-basics',
    );
  });

  test('Find an error in a collapsed section', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Simulate validation errors' }).click();

    const summary = page.locator('#error-summary');
    await expect(summary).toBeVisible();
    await expect(summary.getByRole('listitem')).toHaveCount(4);
    await expect(page.locator('a[data-section-id="section-media"] .outline-error')).toHaveText('1 error');

    await summary.getByRole('link', { name: /Alternative text/ }).click();
    await expect(page.locator('#section-media')).toHaveAttribute('open', '');
    await expect(page.locator('#alt-text')).toBeFocused();
    await expect(page.locator('#alt-text-error')).toBeVisible();
    // Sensitivity check (instrument-sensitivity.spec.ts): focus and visibility
    // alone stayed green when the error association was removed. Check the
    // computed description, so "the error should be identifiable" is testable.
    await expect(page.locator('#alt-text')).toHaveAccessibleDescription(/Alternative text is required/);
    await expect(page.locator('a[data-section-id="section-media"]')).toHaveAttribute('aria-current', 'location');

    await page.locator('#alt-text').fill('A protected cycling lane separated from motor traffic');
    await expect(page.locator('a[data-section-id="section-media"] .outline-error')).toBeHidden();
    await expect(summary.getByRole('listitem')).toHaveCount(3);
  });

  test('Correct all errors and save', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Simulate validation errors' }).click();
    const summary = page.locator('#error-summary');

    await summary.getByRole('link', { name: /Alternative text/ }).click();
    await page.locator('#alt-text').fill('A protected cycling lane separated from motor traffic');

    await summary.getByRole('link', { name: /Tags/ }).click();
    await page.getByLabel('Accessibility').check();

    await summary.getByRole('link', { name: /Menu link title/ }).click();
    await page.locator('#provide-menu-link').check();
    await page.locator('#menu-title').fill('Designing for everyone');

    await summary.getByRole('link', { name: /URL alias/ }).click();
    await page.locator('#url-alias').fill('guides/designing-for-everyone');

    await expect(page.locator('#error-summary')).toBeHidden();
    await page.getByRole('button', { name: 'Save (simulated)' }).click();
    await expect(page.locator('#demo-status')).toContainText('Saved (simulated)');
  });

  test('Expand and collapse all sections', async ({ page }) => {
    await open(page);
    const total = await page.locator('details[data-outline-section]').count();
    expect(total).toBeGreaterThan(3);

    await page.getByRole('button', { name: 'Collapse all sections' }).click();
    await expect(page.locator('details[data-outline-section][open]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Expand all sections' }).click();
    await expect(page.locator('details[data-outline-section][open]')).toHaveCount(total);
  });

  test('Preserve unsaved content', async ({ page }) => {
    await open(page);
    await page.locator('#title').fill('Draft title that must survive navigation');
    await page.locator('#body').fill('Draft body that must survive the outline toggle.');

    await page.getByLabel('Show form outline').uncheck();
    await expect(page.locator('#form-outline')).toBeHidden();
    await page.getByLabel('Show form outline').check();
    await expect(page.locator('#form-outline')).toBeVisible();

    await page.getByRole('button', { name: 'Collapse all sections' }).click();
    await page.getByRole('button', { name: 'Expand all sections' }).click();

    await expect(page.locator('#title')).toHaveValue('Draft title that must survive navigation');
    await expect(page.locator('#body')).toHaveValue('Draft body that must survive the outline toggle.');
  });

  test('Add, reorder and remove a component', async ({ page }) => {
    await open(page);
    const before = await page.locator('#outline-list a').count();
    await page.getByRole('button', { name: 'Add component' }).click();

    const newLink = page.locator('a[data-section-id="component-new-4"]');
    await expect(newLink).toBeVisible();
    await expect(newLink).toContainText('New component 4');
    await expect(page.locator('#outline-list a')).toHaveCount(before + 1);
    await expect(page.locator('#component-new-4 > summary')).toBeFocused();

    await page.locator('#component-new-4').getByRole('button', { name: 'Move up' }).click();
    await expect(page.locator('#outline-list a')).toHaveCount(before + 1);

    await page.locator('#component-new-4').getByRole('button', { name: 'Remove' }).click();
    await expect(page.locator('#outline-list a')).toHaveCount(before);
  });

  test('Keyboard-only navigation opens ancestors and focuses the destination', async ({ page }) => {
    await open(page);
    await page.locator('a[data-section-id="component-card-1"]').focus();
    await page.keyboard.press('Enter');

    await expect(page.locator('#section-components')).toHaveAttribute('open', '');
    await expect(page.locator('#component-cards-1')).toHaveAttribute('open', '');
    await expect(page.locator('#component-card-1')).toHaveAttribute('open', '');
    await expect(page.locator('#component-card-1 > summary')).toBeFocused();
  });

  test('Navigate directly to a nested component', async ({ page }) => {
    await open(page);
    await page.locator('a[data-section-id="component-card-2"]').click();
    await expect(page.locator('#component-card-2 > summary')).toBeFocused();
    await expect(page.locator('#component-card-2')).toHaveAttribute('open', '');
    await expect(page.locator('#component-card-2 > summary')).toContainText('Card: Keep your place');
  });

  test('Restore outline preferences', async ({ page }) => {
    await open(page);
    await page.getByLabel('Dark', { exact: true }).check();
    await page.getByLabel('Right to left').check();
    await page.getByLabel('Show form outline').uncheck();

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#form-outline')).toBeHidden();

    await page.evaluate(() => window.localStorage.clear());
  });

  test('Narrow viewport reflows without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeVisible();
    await expect(page.locator('#outline-list a').first()).toBeVisible();
  });

  test('Increased text spacing does not create horizontal scrolling', async ({ page }) => {
    await open(page);
    await page.addStyleTag({
      content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
        p { margin-block-end: 2em !important; }`,
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('Forced colours and reduced motion', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await open(page);
    const behavior = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
    expect(behavior).toBe('auto');
    await page.getByRole('button', { name: 'Collapse all sections' }).click();
    await page.getByRole('button', { name: 'Expand all sections' }).click();
    await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeVisible();
  });

  test('Axe finds no critical or serious violations', async ({ page }) => {
    await open(page);
    const states: Array<[string, AxeViolation[]]> = [];
    states.push(['initial', await scan(page)]);

    await page.getByRole('button', { name: 'Simulate validation errors' }).click();
    states.push(['validation errors', await scan(page)]);

    await page.getByRole('button', { name: 'Collapse all sections' }).click();
    states.push(['collapsed', await scan(page)]);

    await page.getByLabel('Dark', { exact: true }).check();
    states.push(['dark', await scan(page)]);

    await page.getByLabel('Right to left').check();
    states.push(['rtl', await scan(page)]);

    const blocking = states.flatMap(([state, violations]) => violations
      .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
      .map((violation) => `${state}: ${violation.id} (${violation.impact}): ${violation.nodes.length} node(s)`));
    expect(blocking).toEqual([]);
  });
});

test.describe('Form outline without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Operation without JavaScript', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('#form-outline')).toBeHidden();
    await expect(page.locator('#title')).toBeVisible();
    await page.locator('#section-media > summary').click();
    await expect(page.locator('#section-media')).toHaveAttribute('open', '');
    await expect(page.locator('#alt-text')).toBeVisible();
  });
});
