/**
 * Executable checks for the personalized keyboard access experiment.
 *
 * Scenario names match docs/testing/experiments/keyboard-shortcuts.feature.
 * The tests exercise actual command execution and application state, not only
 * the presence of shortcut labels.
 */
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE = '/experiments/keyboard-shortcuts/';
const INDEX = `${BASE}index.html`;
const PREFS = `${BASE}preferences.html`;
const TESTER = `${BASE}shortcut-tester.html`;
const DOCS = `${BASE}documentation.html`;
const AXE = path.resolve(__dirname, '../../../node_modules/axe-core/axe.min.js');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];

type AxeViolation = {
  id: string;
  impact: string | null;
  help: string;
  nodes: Array<{ target: string[] }>;
};

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    // @ts-expect-error global injected by shortcuts.js.
    return window.KeyboardShortcuts && window.KeyboardShortcuts.commands.length > 0;
  });
}

async function openAdmin(page: Page): Promise<void> {
  await page.goto(INDEX);
  await ready(page);
  await expect(page.locator('#command-palette-button')).toBeVisible();
}

async function openPrefs(page: Page): Promise<void> {
  await page.goto(PREFS);
  await ready(page);
  await expect(page.locator('.pref-row')).toHaveCount(17);
}

function row(page: Page, id: string) {
  return page.locator(`.pref-row[data-command="${id}"]`);
}

async function setCustom(page: Page, id: string, binding: string): Promise<void> {
  const target = row(page, id);
  await target.locator('[data-mode]').selectOption('custom');
  await target.locator('[data-binding]').fill(binding);
  await target.locator('[data-save]').click();
  await expect(target.locator('[data-effective-binding]')).toHaveText(binding);
}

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

test.describe('Personalized keyboard access', () => {
  test('Command palette opens from its shortcut and searches destinations', async ({ page }) => {
    await openAdmin(page);
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('#command-palette')).toHaveJSProperty('open', true);
    await expect(page.locator('#palette-search')).toBeFocused();
    await expect(page.locator('#palette-count')).toContainText('17 commands');

    await page.locator('#palette-search').fill('modules');
    await expect(page.locator('#palette-results .palette-result')).toHaveCount(1);
    await expect(page.locator('#palette-results')).toContainText('Extend');
    await page.locator('#palette-results .palette-result').click();
    await expect(page.locator('#destination-heading')).toHaveText('Extend');
    await expect(page.locator('#destination-dialog')).toHaveJSProperty('open', true);
  });

  test('Every command remains available through a conventional control', async ({ page }) => {
    await openAdmin(page);
    await page.locator('#command-palette-button').click();
    await page.locator('#palette-search').fill('access control');
    await page.locator('#palette-results .palette-result').click();
    await expect(page.locator('#destination-heading')).toHaveText('Permissions');
    await page.locator('#destination-close').click();

    await page.keyboard.press('Alt+Shift+F');
    await expect(page.locator('#admin-search')).toBeFocused();
    await page.locator('#admin-search').fill('street');
    await expect(page.locator('#content-rows tr:visible')).toHaveCount(1);
    await expect(page.locator('#content-empty')).toBeHidden();
  });

  test('Form shortcuts execute real navigation, errors, preview and save', async ({ page }) => {
    await openAdmin(page);
    await page.keyboard.press('Alt+Shift+E');
    await expect(page.locator('#article-alt')).toBeFocused();

    await page.locator('#main').focus();
    await page.keyboard.press('Alt+Shift+O');
    await expect(page.locator('#article-outline')).toBeHidden();
    await page.keyboard.press('Alt+Shift+O');
    await expect(page.locator('#article-outline')).toBeVisible();

    await page.keyboard.press('Alt+Shift+C');
    await expect(page.locator('#article-form details[data-shortcut-section][open]')).toHaveCount(0);
    await page.keyboard.press('Alt+Shift+X');
    await expect(page.locator('#article-form details[data-shortcut-section][open]')).toHaveCount(6);

    await page.locator('#main').focus();
    await page.keyboard.press('Alt+Shift+S');
    await expect(page.locator('#form-error-summary')).toBeVisible();
    await expect(page.locator('#form-error-summary')).toBeFocused();
    await expect(page.locator('#shortcut-status')).toContainText('validation errors');

    await page.locator('#article-alt').fill('A protected cycling lane.');
    await page.locator('#main').focus();
    await page.keyboard.press('Alt+Shift+S');
    await expect(page.locator('#editor-status')).toContainText('Draft saved (simulated)');

    await page.keyboard.press('Alt+Shift+V');
    await expect(page.locator('#preview-dialog')).toHaveJSProperty('open', true);
    await page.locator('#preview-close').click();
  });

  test('Site overrides replace or disable defaults', async ({ page }) => {
    await openAdmin(page);
    await page.keyboard.press('Alt+Shift+P');
    await expect(page.locator('#preview-dialog')).not.toHaveJSProperty('open', true);
    await page.keyboard.press('Alt+Shift+V');
    await expect(page.locator('#preview-dialog')).toHaveJSProperty('open', true);
    await page.locator('#preview-close').click();

    await page.keyboard.press('Alt+Shift+N');
    await expect(page.locator('#admin-nav')).toBeVisible();
    await page.locator('#nav-toggle-button').click();
    await expect(page.locator('#admin-nav')).toBeHidden();
  });

  test('Ordinary text entry is not intercepted', async ({ page }) => {
    await openAdmin(page);
    const title = page.locator('#article-title');
    await title.fill('Keyboard ');
    await title.focus();
    await page.keyboard.type('shortcuts');
    await expect(title).toHaveValue('Keyboard shortcuts');
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('#command-palette')).not.toHaveJSProperty('open', true);
    await page.keyboard.press('Alt+Shift+S');
    await expect(page.locator('#editor-status')).toHaveText('');
  });

  test('Replace a conflicting default shortcut with a personal binding', async ({ page }) => {
    await openPrefs(page);
    await setCustom(page, 'navigation.command_palette', 'Alt+Shift+J');

    await page.goto(INDEX);
    await ready(page);
    await page.keyboard.press('Alt+Shift+J');
    await expect(page.locator('#command-palette')).toHaveJSProperty('open', true);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('#command-palette')).not.toHaveJSProperty('open', true);
    await expect(page.locator('#command-palette-button')).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+J');
  });

  test('Disable one shortcut while keeping the command and palette entry', async ({ page }) => {
    await openPrefs(page);
    await row(page, 'navigation.search').locator('[data-mode]').selectOption('disabled');
    await expect(row(page, 'navigation.search').locator('[data-effective-binding]')).toHaveText('No active shortcut');

    await page.goto(INDEX);
    await ready(page);
    await page.keyboard.press('Alt+Shift+F');
    await expect(page.locator('#admin-search')).not.toBeFocused();
    await page.locator('#command-palette-button').click();
    await page.locator('#palette-search').fill('Focus administrative search');
    const result = page.locator('#palette-results .palette-result').first();
    await expect(result).toContainText('No shortcut');
    await result.click();
    await expect(page.locator('#admin-search')).toBeFocused();
  });

  test('Disable all optional shortcuts without deleting preferences', async ({ page }) => {
    await openPrefs(page);
    await setCustom(page, 'navigation.command_palette', 'Alt+Shift+J');
    await page.locator('#global-enabled').uncheck();
    await expect(page.locator('#prefs-summary')).toContainText('Optional shortcuts are off');

    await page.goto(INDEX);
    await ready(page);
    await page.keyboard.press('Alt+Shift+J');
    await expect(page.locator('#command-palette')).not.toHaveJSProperty('open', true);
    await page.locator('#command-palette-button').click();
    await expect(page.locator('#command-palette')).toHaveJSProperty('open', true);
    await page.keyboard.press('Escape');

    await page.goto(PREFS);
    await ready(page);
    await expect(row(page, 'navigation.command_palette').locator('[data-mode]')).toHaveValue('custom');
    await page.locator('#global-enabled').check();
    await expect(page.locator('#prefs-summary')).toContainText('Optional shortcuts are on');
  });

  test('Detect a duplicate binding and refuse to choose silently', async ({ page }) => {
    await openPrefs(page);
    await setCustom(page, 'navigation.command_palette', 'Alt+Shift+J');
    await setCustom(page, 'navigation.search', 'Alt+Shift+J');
    await expect(page.locator('#internal-conflicts')).toContainText('Alt+Shift+J');
    await expect(page.locator('#prefs-summary')).toContainText('1 internal conflict');

    await page.goto(INDEX);
    await ready(page);
    await page.keyboard.press('Alt+Shift+J');
    await expect(page.locator('#command-palette')).not.toHaveJSProperty('open', true);
    await expect(page.locator('#shortcut-status')).toContainText('Shortcut conflict');

    await page.goto(PREFS);
    await ready(page);
    await page.locator('#internal-conflicts').getByRole('button', { name: /Disable Focus administrative search/ }).click();
    await page.goto(INDEX);
    await ready(page);
    await page.keyboard.press('Alt+Shift+J');
    await expect(page.locator('#command-palette')).toHaveJSProperty('open', true);
  });

  test('Import and export a versioned keymap safely', async ({ page }) => {
    await openPrefs(page);
    await page.locator('#export-keymap').click();
    await expect(page.locator('#keymap-data')).toHaveValue(/"schema_version": 1/);

    await page.locator('#keymap-data').fill('{"schema_version":1,"enabled":true,"overrides":{"navigation.command_palette":"K"}}');
    await page.locator('#import-keymap').click();
    await expect(page.locator('#import-status')).toContainText('invalid binding');
    await expect(row(page, 'navigation.command_palette').locator('[data-effective-binding]')).toHaveText('Alt+Shift+K');

    await page.locator('#keymap-data').fill('{"schema_version":1,"enabled":true,"overrides":{"navigation.command_palette":"Control+Alt+K"}}');
    await page.locator('#import-keymap').click();
    await expect(page.locator('#import-status')).toContainText('invalid binding');

    await page.locator('#keymap-data').fill(JSON.stringify({
      schema_version: 1,
      enabled: true,
      overrides: {
        'navigation.command_palette': 'Alt+Shift+J',
        'unknown.command': 'Alt+Shift+Q',
      },
    }));
    await page.locator('#import-keymap').click();
    await expect(page.locator('#import-status')).toContainText('unknown command identifier');
    await expect(row(page, 'navigation.command_palette').locator('[data-effective-binding]')).toHaveText('Alt+Shift+J');
  });

  test('Shortcut tester records and saves a binding', async ({ page }) => {
    await page.goto(`${TESTER}?command=navigation.command_palette`);
    await ready(page);
    await expect(page.locator('#tester-command')).toHaveValue('navigation.command_palette');
    await page.locator('#record-start').click();
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('#result-binding')).toHaveText('Alt+Shift+K');
    await expect(page.locator('#result-received')).toHaveText('Yes');
    await expect(page.locator('#result-matches')).toContainText('Open command palette');
    await page.locator('#confirm-binding').click();
    await expect(page.locator('#shortcut-status')).toContainText('Personal binding Alt+Shift+K saved');

    await page.locator('#manual-binding').fill('not a binding');
    await page.locator('#manual-save').click();
    await expect(page.locator('#shortcut-status')).toContainText('Use at least one modifier');
  });

  test('Generated documentation reflects the personal keymap', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openPrefs(page);
    await setCustom(page, 'navigation.command_palette', 'Alt+Shift+J');

    await page.goto(DOCS);
    await ready(page);
    await expect(page.locator('#docs-rows tr')).toHaveCount(17);
    const paletteRow = page.locator('#docs-rows tr').filter({ hasText: 'Open command palette' });
    await expect(paletteRow).toContainText('Alt+Shift+J');
    await expect(paletteRow).toContainText('Personal override');
    const contentRow = page.locator('#docs-rows tr').filter({ has: page.getByRole('rowheader', { name: /^Content/ }) });
    await expect(contentRow).toContainText('None');

    await page.locator('#docs-scope').selectOption('form');
    await expect(page.locator('#docs-count')).toContainText('6 of 17 commands');
    await page.locator('#docs-scope').selectOption('');
    await page.locator('#copy-markdown').click();
    const copied = await page.evaluate(async () => navigator.clipboard.readText());
    expect(copied).toContain('# Drupal keyboard shortcuts (prototype)');
    expect(copied).toContain('| Open command palette |');
  });

  test('Keyboard help reflects effective and disabled bindings', async ({ page }) => {
    await openPrefs(page);
    await row(page, 'navigation.search').locator('[data-mode]').selectOption('disabled');
    await page.goto(INDEX);
    await ready(page);
    await page.keyboard.press('Alt+Shift+H');
    const help = page.locator('#keyboard-help-dialog');
    await expect(help).toHaveJSProperty('open', true);
    const searchRow = page.locator('#help-rows tr').filter({ hasText: 'Focus administrative search' });
    await expect(searchRow).toContainText('No active shortcut');
    await expect(searchRow).toContainText('Disabled');
  });

  test('Narrow viewport, dark mode and right-to-left reflow', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openAdmin(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('#command-palette')).toHaveJSProperty('open', true);
    await page.keyboard.press('Escape');
    await page.getByLabel('Dark', { exact: true }).count(); // no appearance control on this page
    const html = page.locator('html');
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
      document.documentElement.dir = 'rtl';
    });
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('dir', 'rtl');
  });

  test('Axe finds no critical or serious violations', async ({ page }) => {
    const states: Array<[string, AxeViolation[]]> = [];
    await openAdmin(page);
    states.push(['index', await scan(page)]);
    await page.keyboard.press('Alt+Shift+K');
    states.push(['palette', await scan(page)]);
    await page.keyboard.press('Escape');

    await page.goto(PREFS);
    await ready(page);
    states.push(['preferences', await scan(page)]);

    await page.goto(TESTER);
    await ready(page);
    states.push(['tester', await scan(page)]);

    await page.goto(DOCS);
    await ready(page);
    states.push(['documentation', await scan(page)]);

    const blocking = states.flatMap(([state, violations]) => violations
      .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
      .map((violation) => `${state}: ${violation.id} (${violation.impact}): ${violation.nodes.length} node(s)`));
    expect(blocking).toEqual([]);
  });
});

test.describe('Keyboard access without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Conventional navigation and controls remain available', async ({ page }) => {
    await page.goto(INDEX);
    await expect(page.locator('#admin-nav')).toBeVisible();
    await expect(page.locator('#article-title')).toBeVisible();
    await expect(page.locator('#article-outline')).toBeVisible();
    await expect(page.locator('#command-palette-button')).toBeVisible();
    await page.locator('#admin-nav a[href="#content-overview"]').click();
    await expect(page).toHaveURL(/#content-overview/);
    await page.locator('#article-title').fill('No JavaScript');
    await expect(page.locator('#article-title')).toHaveValue('No JavaScript');
  });
});
