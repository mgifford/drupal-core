/**
 * Executable checks for the contextual alternative text prototype.
 *
 * Scenario names match docs/testing/experiments/contextual-alt-text.feature.
 * The page is static; no Drupal site or external service is used.
 */
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PAGE = '/experiments/contextual-alt-text/';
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
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
    return result.violations as AxeViolation[];
  }, AXE_TAGS);
}

async function open(page: Page): Promise<void> {
  await page.goto(PAGE);
  await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeVisible();
}

async function chooseContext(page: Page, label: string): Promise<void> {
  await page.getByLabel(label).check();
}

test.describe('Contextual alternative text', () => {
  test('Reuse an image in two different contexts', async ({ page }) => {
    await open(page);
    const shared = await page.locator('#shared-default-alt').inputValue();

    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane separated from motor traffic by bollards.');
    await page.locator('#reviewed').check();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'contextual');

    await chooseContext(page, 'Urban forestry');
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'contextual');
    await expect(page.locator('#occurrence-alt')).toHaveValue('Mature street trees shading the pavement and the protected cycle lane.');

    await chooseContext(page, 'Cycling infrastructure');
    await expect(page.locator('#occurrence-alt')).toHaveValue('A protected cycling lane separated from motor traffic by bollards.');
    await expect(page.locator('#shared-default-alt')).toHaveValue(shared);
    await expect(page.locator('#shared-alt-readout')).toHaveText(shared);
  });

  test('Mark an individual occurrence as decorative', async ({ page }) => {
    await open(page);
    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane.');
    await page.locator('#reviewed').check();

    await page.getByLabel('This image is decorative in this context').check();
    await page.locator('#reviewed').check();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'decorative');
    await expect(page.locator('#markup-output')).toContainText('alt=""');

    await chooseContext(page, 'Urban forestry');
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'contextual');
    await expect(page.locator('#occurrence-alt')).toHaveValue('Mature street trees shading the pavement and the protected cycle lane.');
    await expect(page.locator('#shared-default-alt')).toHaveValue('Street scene with a cycling lane, trees, a pedestrian crossing, buildings and a bus.');
  });

  test('Correct an unresolved alternative', async ({ page }) => {
    await open(page);
    const outlineLink = page.locator('a[data-section-id="section-occurrence"]');
    await expect(outlineLink.locator('.outline-error')).toHaveText('1 needs review');

    await outlineLink.click();
    await expect(page.locator('input[name="alt-mode"][value="review"]')).toBeFocused();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'review');

    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane separated from motor traffic by bollards.');
    await page.locator('#reviewed').check();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'contextual');
    await expect(outlineLink.locator('.outline-error')).toBeHidden();

    await page.getByRole('button', { name: 'Save occurrence (simulated)' }).click();
    await expect(page.locator('#demo-status')).toContainText('Occurrence saved (simulated)');
  });

  test('Keyboard-only authoring', async ({ page }) => {
    await open(page);
    await page.locator('a[data-section-id="section-occurrence"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('input[name="alt-mode"][value="review"]')).toBeFocused();

    await page.getByLabel('Provide contextual alternative text').focus();
    await page.keyboard.press('Space');
    await expect(page.getByLabel('Provide contextual alternative text')).toBeChecked();

    await page.locator('#occurrence-alt').fill('A protected cycling lane beside street trees.');
    await page.locator('#reviewed').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'contextual');
  });

  test('Three states are programmatically distinguishable', async ({ page }) => {
    await open(page);
    const badge = page.locator('#occurrence-state');
    await expect(badge).toHaveAttribute('data-state', 'review');
    await expect(badge).toContainText('Needs review');

    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane.');
    await page.locator('#reviewed').check();
    await expect(badge).toHaveAttribute('data-state', 'contextual');
    await expect(badge).toContainText('Contextual alternative provided');

    await page.getByLabel('This image is decorative in this context').check();
    await page.locator('#reviewed').check();
    await expect(badge).toHaveAttribute('data-state', 'decorative');
    await expect(badge).toContainText('Explicitly decorative');
  });

  test('Changing shared asset metadata does not change reviewed occurrences', async ({ page }) => {
    await open(page);
    await chooseContext(page, 'Urban forestry');
    const before = await page.locator('#occurrence-alt').inputValue();
    const beforeMarkup = await page.locator('#markup-output').textContent();

    await page.locator('#shared-default-alt').fill('A new shared description that should not overwrite contextual text.');
    await page.getByRole('button', { name: 'Save shared metadata (simulated)' }).click();

    await expect(page.locator('#occurrence-alt')).toHaveValue(before);
    await expect(page.locator('#markup-output')).toHaveText(beforeMarkup ?? '');
    await page.check('input[name="preview-source"][value="shared"]');
    await expect(page.locator('#markup-output')).toContainText('A new shared description');
  });

  test('Inspect the resulting HTML and JSON', async ({ page }) => {
    await open(page);
    await expect(page.locator('#markup-output')).toHaveText(/<!-- Unresolved: no publishable/);
    const unresolvedMarkup = await page.locator('#markup-output').textContent();
    expect(unresolvedMarkup).not.toMatch(/\n<img/);

    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane with bollards beside trees.');
    await page.locator('#reviewed').check();
    await expect(page.locator('#markup-output')).toContainText('alt="A protected cycling lane with bollards beside trees."');

    const json = JSON.parse(await page.locator('#json-output').textContent() ?? '{}');
    expect(json.media_id).toBe('street-001');
    expect(json.alternative.mode).toBe('contextual');
    expect(json.alternative.review_status).toBe('reviewed');
    expect(json.alternative.language).toBe('en');
  });

  test('A functional linked image cannot be decorative', async ({ page }) => {
    await open(page);
    await chooseContext(page, 'Functional linked image');
    await expect(page.getByLabel('This image is decorative in this context')).toBeDisabled();
    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('Read the full street design guide.');
    await page.locator('#reviewed').check();
    await expect(page.locator('#markup-output')).toContainText('<a href="#research">');
    await expect(page.locator('#markup-output')).toContainText('alt="Read the full street design guide."');
  });

  test('Checker separates failures, warnings and human review', async ({ page }) => {
    await open(page);
    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('a[data-section-id="section-checker"]').click();
    await page.getByRole('button', { name: 'Run checker' }).click();
    await expect(page.locator('.checker-item--fail')).toContainText('missing alternative text');
    await expect(page.locator('.checker-item--human').filter({ hasText: 'requires review' }).first()).toBeVisible();
    await expect(page.locator('.checker-item--pass').filter({ hasText: 'explicitly decorative' }).first()).toBeVisible();
  });

  test('Legacy policy can block publication only when explicitly selected', async ({ page }) => {
    await open(page);
    await page.locator('a[data-section-id="section-legacy"]').click();
    await page.selectOption('#legacy-policy', 'advisory');
    await page.getByRole('button', { name: 'Save article (simulated)' }).click();
    await expect(page.locator('#demo-status')).toContainText('Article saved (simulated)');

    await page.selectOption('#legacy-policy', 'block');
    await page.getByRole('button', { name: 'Save article (simulated)' }).click();
    await expect(page.locator('#demo-status')).toContainText('Publication blocked (simulated)');
  });

  test('AI suggestion remains a suggestion until reviewed', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Suggest alternative text (simulated AI)' }).click();
    await expect(page.locator('#ai-suggestion')).toBeVisible();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'review');

    await page.getByRole('button', { name: 'Apply suggestion' }).click();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'review');
    await expect(page.locator('#occurrence-alt')).toHaveValue('A protected cycling lane separated from motor traffic by a row of bollards.');
    await page.locator('#reviewed').check();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'contextual');
  });

  test('Undo a saved occurrence change', async ({ page }) => {
    await open(page);
    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('Temporary contextual text.');
    await page.locator('#reviewed').check();
    await page.getByRole('button', { name: 'Save occurrence (simulated)' }).click();
    await page.getByRole('button', { name: 'Undo last change' }).click();
    await expect(page.locator('#occurrence-alt')).toHaveValue('');
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'review');
  });

  test('Change the content language without machine translation', async ({ page }) => {
    await open(page);
    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane.');
    await page.locator('#reviewed').check();
    await page.selectOption('#occurrence-language', 'fr');
    const json = JSON.parse(await page.locator('#json-output').textContent() ?? '{}');
    expect(json.alternative.language).toBe('fr');
    expect(json.alternative.text).toBe('A protected cycling lane.');
  });

  test('Reset an occurrence override without changing the shared asset', async ({ page }) => {
    await open(page);
    const shared = await page.locator('#shared-default-alt').inputValue();
    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('Temporary contextual text.');
    await page.locator('#reviewed').check();
    await page.getByRole('button', { name: 'Save occurrence (simulated)' }).click();
    await page.getByRole('button', { name: 'Reset override' }).click();
    await expect(page.locator('#occurrence-state')).toHaveAttribute('data-state', 'review');
    await expect(page.locator('#occurrence-alt')).toHaveValue('');
    await expect(page.locator('#shared-default-alt')).toHaveValue(shared);
  });

  test('Restore appearance, direction, outline and preview preferences', async ({ page }) => {
    await open(page);
    await page.getByLabel('Dark', { exact: true }).check();
    await page.getByLabel('Right to left').check();
    await page.getByLabel('Show form outline').uncheck();
    await page.check('input[name="preview-source"][value="shared"]');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#occurrence-outline')).toBeHidden();
    await expect(page.locator('input[name="preview-source"][value="shared"]')).toBeChecked();

    await page.evaluate(() => window.localStorage.clear());
  });

  test('Narrow viewport reflows without horizontal scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeVisible();
  });

  test('Axe finds no critical or serious violations', async ({ page }) => {
    await open(page);
    const states: Array<[string, AxeViolation[]]> = [];
    states.push(['initial', await scan(page)]);

    await page.getByLabel('Provide contextual alternative text').check();
    await page.locator('#occurrence-alt').fill('A protected cycling lane.');
    states.push(['contextual', await scan(page)]);

    await page.getByLabel('This image is decorative in this context').check();
    states.push(['decorative', await scan(page)]);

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
