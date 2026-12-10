/**
 * Browser checks for the Drupal Keyboard Access module JavaScript.
 *
 * These run against a minimal static panel fixture. They exercise the real
 * module JS, not PHP, routing or Drupal's render cache. The opt-in Drupal spec
 * covers installation and server-side integration when a site is available.
 */
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const MODULE_JS = path.resolve(__dirname, '../../../modules/custom/drupal_keyboard_access/js/keyboard-access.js');
const PANEL = `
  <section class="dka" data-dka aria-label="Experimental keyboard access">
    <div class="dka-controls">
      <button type="button" data-dka-open="palette" hidden>Command palette</button>
      <button type="button" data-dka-open="help" hidden>Keyboard help</button>
      <a href="/admin/keyboard-access/preferences">Keyboard preferences</a>
      <a href="/admin/keyboard-access/documentation">Keyboard documentation</a>
    </div>
    <dialog class="dka-dialog" data-dka-dialog aria-labelledby="dka-title" hidden>
      <h2 id="dka-title">Keyboard commands</h2>
      <p>Use the links or your own shortcut.</p>
      <label for="dka-search">Find a command</label>
      <input type="search" id="dka-search" data-dka-search autocomplete="off">
      <p role="status" data-dka-status></p>
      <ul class="dka-list" data-dka-list>
        <li data-dka-command="navigation.command_palette" data-dka-binding="Alt+Shift+K" data-dka-action="palette" data-dka-scope="administration"><button type="button" data-dka-execute>Open command palette</button><span class="dka-description">Search pages.</span></li>
        <li data-dka-command="form.first_error" data-dka-binding="Alt+Shift+E" data-dka-action="first_error" data-dka-scope="form"><button type="button" data-dka-execute>Find first validation error</button><span class="dka-description">Focus the first invalid field.</span></li>
        <li data-dka-command="form.outline_toggle" data-dka-binding="Alt+Shift+O" data-dka-action="outline_toggle" data-dka-scope="form"><button type="button" data-dka-execute>Toggle form outline</button><span class="dka-description">Show or hide the outline.</span></li>
        <li data-dka-command="form.collapse_all" data-dka-binding="Alt+Shift+C" data-dka-action="collapse_all" data-dka-scope="form"><button type="button" data-dka-execute>Collapse all form sections</button><span class="dka-description">Collapse details.</span></li>
        <li data-dka-command="form.expand_all" data-dka-binding="Alt+Shift+X" data-dka-action="expand_all" data-dka-scope="form"><button type="button" data-dka-execute>Expand all form sections</button><span class="dka-description">Expand details.</span></li>
        <li data-dka-command="navigation.content" data-dka-binding="" data-dka-action="" data-dka-scope="administration"><a href="/admin/content" data-dka-execute>Content</a><span class="dka-description">Find content.</span></li>
      </ul>
      <button type="button" data-dka-close>Close</button>
    </dialog>
  </section>
  <nav class="form-outline" aria-label="Form outline"><a href="#section">Section</a></nav>
  <form>
    <details open><summary>Title</summary><label>Title <input id="title"></label></details>
    <details open><summary>Body</summary><label>Body <input id="body" aria-invalid="true"></label></details>
  </form>
  <main>Main content</main>
`;

async function setup(page: Page): Promise<void> {
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Module fixture</title></head><body>${PANEL}</body></html>`);
  await page.addScriptTag({
    content: `
      window.Drupal = {
        behaviors: {},
        t: (text, args = {}) => text.replace(/@(\\w+)/g, (_, key) => args['@' + key] ?? ''),
        formatPlural: (count, one, other) => (count === 1 ? one : other).replace('@count', String(count)),
      };
      window.once = (id, selector, context) => Array.from(context.querySelectorAll(selector));
      window.drupalSettings = {
        drupalKeyboardAccess: {
          conflicts: [{ id: 'macos-option-shift-letters', bindings: ['Alt+Shift+K'], environment: 'macOS', note: 'Option+Shift may produce a character.', evidence: 'assumption', confidence: 'medium' }],
        },
      };
    `,
  });
  await page.addScriptTag({ path: MODULE_JS });
  await page.evaluate(() => window.Drupal.behaviors.drupalKeyboardAccess.attach(document));
}

test.describe('Drupal keyboard access module JavaScript', () => {
  test('reveals the palette control and filters commands', async ({ page }) => {
    await setup(page);
    const trigger = page.locator('[data-dka-open="palette"]');
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(page.locator('[data-dka-dialog]')).toHaveJSProperty('open', true);
    await expect(page.locator('[data-dka-status]')).toContainText('6 commands found');
    await page.locator('[data-dka-search]').fill('first');
    await expect(page.locator('[data-dka-status]')).toContainText('1 command found');
    await expect(page.locator('[data-dka-command="form.first_error"]')).toBeVisible();
    await expect(page.locator('[data-dka-command="navigation.content"]')).toBeHidden();
  });

  test('runs safe form actions from the keyboard', async ({ page }) => {
    await setup(page);
    await page.locator('body').click();
    await page.keyboard.press('Alt+Shift+E');
    await expect(page.locator('#body')).toBeFocused();

    await page.locator('body').click();
    await page.keyboard.press('Alt+Shift+O');
    await expect(page.locator('nav.form-outline')).toBeHidden();
    await page.keyboard.press('Alt+Shift+O');
    await expect(page.locator('nav.form-outline')).toBeVisible();

    await page.keyboard.press('Alt+Shift+C');
    await expect(page.locator('form details[open]')).toHaveCount(0);
    await page.keyboard.press('Alt+Shift+X');
    await expect(page.locator('form details[open]')).toHaveCount(2);
  });

  test('does not intercept typing in a text field', async ({ page }) => {
    await setup(page);
    await page.locator('#title').fill('Keyboard ');
    await page.locator('#title').focus();
    await page.keyboard.type('shortcuts');
    await expect(page.locator('#title')).toHaveValue('Keyboard shortcuts');
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('[data-dka-dialog]')).not.toHaveJSProperty('open', true);
  });

  test('shows attributed external conflict warnings', async ({ page }) => {
    await setup(page);
    const row = page.locator('[data-dka-command="navigation.command_palette"]');
    await expect(row).toContainText('Potential external conflict');
    await expect(row).toContainText('macOS');
  });

  test('keeps the palette available when all shortcuts are disabled', async ({ page }) => {
    await page.setContent(`<!doctype html><html lang="en"><body>${PANEL.replace('data-dka-binding="Alt+Shift+K"', 'data-dka-binding=""')}</body></html>`);
    await page.addScriptTag({
      content: `window.Drupal = {behaviors:{}, t:(text,args={})=>text.replace(/@(\\w+)/g,(_,key)=>args['@'+key]??''), formatPlural:(count,one,other)=>one.replace('@count', String(count))}; window.once=(id,selector,context)=>Array.from(context.querySelectorAll(selector)); window.drupalSettings={drupalKeyboardAccess:{conflicts:[]}};`,
    });
    await page.addScriptTag({ path: MODULE_JS });
    await page.evaluate(() => window.Drupal.behaviors.drupalKeyboardAccess.attach(document));
    await page.locator('body').click();
    await page.keyboard.press('Alt+Shift+K');
    await expect(page.locator('[data-dka-dialog]')).not.toHaveJSProperty('open', true);
    await expect(page.locator('[data-dka-open="palette"]')).toBeVisible();
  });
});
