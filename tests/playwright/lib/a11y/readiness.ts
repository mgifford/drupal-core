/**
 * Explicit readiness conditions for accessibility checkpoints.
 *
 * Prefer a condition that describes the state you need over a fixed sleep.
 * The DOM-idle fallback is still a heuristic; use it only after asserting the
 * component is present.
 */
import { expect, type Locator, type Page } from '@playwright/test';

export async function waitForDocument(page: Page): Promise<void> {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  });
}

/**
 * Waits for no visible AJAX/Drupal busy state, then for the observed subtree to
 * stop changing for a short idle window. This is not proof that a request has
 * finished; use a specific response/URL/state assertion when one exists.
 */
export async function waitForIdleDom(page: Page, selector = 'body', idleMs = 200): Promise<void> {
  await page.waitForFunction(() => {
    const busy = document.querySelector('[aria-busy="true"], .ajax-progress-throbber, .ajax-progress');
    return !busy;
  });
  await page.waitForFunction(({ selector: targetSelector, idleMs: windowMs }) => {
    return new Promise<boolean>((resolve) => {
      const root = document.querySelector(targetSelector) ?? document.body;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        if (timer) clearTimeout(timer);
        resolve(true);
      };
      const observer = new MutationObserver(() => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(finish, windowMs);
      });
      observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
      timer = setTimeout(finish, windowMs);
      setTimeout(finish, 1500);
    });
  }, { selector, idleMs });
}

export async function waitForDialog(page: Page, accessibleName: string | RegExp): Promise<Locator> {
  const dialog = page.getByRole('dialog', { name: accessibleName });
  await expect(dialog).toBeVisible();
  await waitForIdleDom(page, '[role="dialog"]');
  return dialog;
}

export async function waitForStatus(page: Page, text: string | RegExp): Promise<void> {
  const status = page.getByRole('status').filter({ hasText: text }).first();
  await expect(status).toBeVisible();
}

export async function waitForNoProgress(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .ajax-progress-throbber, .ajax-progress'));
}

/** Waits for an attribute/value change that a test explicitly expects. */
export async function waitForAttribute(page: Page, selector: string, attribute: string, value: string | RegExp): Promise<void> {
  await page.waitForFunction(({ selector: target, attribute: name, value: expected }) => {
    const element = document.querySelector(target);
    if (!element) return false;
    const actual = element.getAttribute(name) ?? '';
    return expected instanceof RegExp ? expected.test(actual) : actual === expected;
  }, { selector, attribute, value });
}
