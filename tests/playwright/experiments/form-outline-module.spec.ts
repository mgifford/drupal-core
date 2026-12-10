/**
 * Checks the Form Outline module JavaScript against a Drupal-like fixture.
 *
 * This is not a Drupal installation test. It verifies the behaviour that the
 * module adds to a form that Drupal has already marked with
 * data-form-outline-section attributes.
 */
import { expect, test } from '@playwright/test';
import path from 'node:path';

const SCRIPT = path.resolve(__dirname, '../../../modules/custom/form_outline/js/form_outline.js');

const STUB = `
  window.Drupal = {
    t: (text) => text,
    formatPlural: (count, singular, plural) => plural.replace('@count', String(count)),
    announce: (message) => { window.lastAnnouncement = message; },
    behaviors: {},
  };
  window.once = (id, selector, context) => Array.from(context.querySelectorAll(selector)).filter((element) => {
    const seen = (element.dataset.once || '').split(' ').filter(Boolean);
    if (seen.includes(id)) return false;
    element.dataset.once = [...seen, id].join(' ');
    return true;
  });
  window.drupalSettings = {
    formOutline: {
      formId: 'node-form-outline-demo-article-form',
      minimumSections: 3,
      defaultState: 'default',
      showErrors: true,
      showBulkControls: true,
    },
  };
`;

const FORM = `
  <style>[hidden] { display: none !important; }</style>
  <div id="page">
    <form id="node-form-outline-demo-article-form" data-form-outline>
      <details id="edit-body" data-form-outline-section data-form-outline-label="Body" open>
        <summary>Body</summary>
        <label for="body">Body</label>
        <textarea id="body"></textarea>
      </details>
      <details id="edit-media" data-form-outline-section data-form-outline-label="Media">
        <summary>Media</summary>
        <div class="form-item">
          <label for="alt">Alternative text</label>
          <input id="alt" type="text">
        </div>
      </details>
      <details id="edit-menu" data-form-outline-section data-form-outline-label="Menu settings">
        <summary>Menu settings</summary>
        <div class="form-item">
          <label for="menu-title">Menu link title</label>
          <input id="menu-title" type="text">
        </div>
      </details>
      <a class="vertical-tabs__menu-link" href="#edit-media" data-test-tab>Media tab</a>
    </form>
  </div>
`;

test.describe('Form outline module JavaScript', () => {
  test.beforeEach(async ({ page }) => {
    await page.setContent(FORM);
    await page.addScriptTag({ content: STUB });
    await page.evaluate(() => {
      document.querySelector('[data-test-tab]')?.addEventListener('click', (event) => {
        event.currentTarget.dataset.clicked = 'true';
      });
    });
    await page.addScriptTag({ path: SCRIPT });
    await page.evaluate(() => {
      window.Drupal.behaviors.formOutline.attach(document, window.drupalSettings);
    });
  });

  test('Builds a named navigation landmark with stable section links', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Form outline' });
    await expect(nav).toBeVisible();
    const links = nav.getByRole('link');
    await expect(links).toHaveCount(3);
    await expect(links.first()).toHaveAttribute('href', '#edit-body');
    await expect(links.first()).toHaveAttribute('aria-current', 'location');
  });

  test('Opens ancestors, activates the vertical tab and moves focus', async ({ page }) => {
    await page.locator('a.form-outline-link[data-section-id="edit-media"]').click();
    await expect(page.locator('#edit-media')).toHaveAttribute('open', '');
    await expect(page.locator('#edit-media > summary')).toBeFocused();
    await expect(page.locator('[data-test-tab]')).toHaveAttribute('data-clicked', 'true');
  });

  test('Shows error counts from Drupal form items', async ({ page }) => {
    await page.evaluate(() => {
      const field = document.getElementById('alt');
      field?.setAttribute('aria-invalid', 'true');
      field?.closest('.form-item')?.classList.add('form-item--error');
    });
    const mediaLink = page.locator('a.form-outline-link[data-section-id="edit-media"]');
    await expect(mediaLink).toContainText('1 error');
    await expect(mediaLink).toHaveClass(/has-error/);
  });

  test('Bulk controls and dismissal preserve the form', async ({ page }) => {
    await page.getByRole('button', { name: 'Collapse all sections' }).click();
    await expect(page.locator('details[data-form-outline-section][open]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Expand all sections' }).click();
    await expect(page.locator('details[data-form-outline-section][open]')).toHaveCount(3);

    await page.getByRole('button', { name: 'Hide form outline' }).click();
    await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeHidden();
    const toggle = page.getByRole('button', { name: 'Show form outline' });
    await expect(toggle).toBeVisible();
    await expect(toggle).toBeFocused();
    await toggle.click();
    await expect(page.getByRole('navigation', { name: 'Form outline' })).toBeVisible();
  });

  test('Rebuilds when an AJAX-like section is added', async ({ page }) => {
    await page.evaluate(() => {
      const form = document.querySelector('form');
      const section = document.createElement('details');
      section.id = 'edit-publishing';
      section.setAttribute('data-form-outline-section', '');
      section.setAttribute('data-form-outline-label', 'Publishing options');
      section.innerHTML = '<summary>Publishing options</summary><p>Added after load.</p>';
      form?.append(section);
    });
    const nav = page.getByRole('navigation', { name: 'Form outline' });
    await expect(nav.getByRole('link')).toHaveCount(4);
    await expect(nav.getByRole('link', { name: 'Publishing options' })).toBeVisible();
  });
});
