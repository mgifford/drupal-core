/**
 * Reusable, failure-message-rich accessibility assertions.
 *
 * These complement axe-core. They assert behaviour (focus, association, state)
 * that a scanner cannot establish.
 */
import { expect, type Locator, type Page } from '@playwright/test';

export async function expectFocused(locator: Locator, message?: string): Promise<void> {
  await expect(locator, message).toBeFocused();
}

export async function expectFocusReturned(trigger: Locator): Promise<void> {
  await expect(trigger).toBeFocused();
}

export async function expectVisibleFocus(locator: Locator): Promise<void> {
  const result = await locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const width = parseFloat(style.outlineWidth);
    return {
      focusVisible: element.matches(':focus-visible'),
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.isFinite(width) ? width : 0,
      outlineColor: style.outlineColor,
      boxShadow: style.boxShadow,
    };
  });
  const hasOutline = result.outlineStyle !== 'none' && result.outlineWidth > 0;
  const hasShadow = result.boxShadow !== 'none';
  // Programmatic focus after a pointer action may match :focus but not
  // :focus-visible. Assert the computed indicator; callers that specifically
  // need :focus-visible should assert it after keyboard interaction.
  expect(hasOutline || hasShadow, `expected a visible focus indicator; got ${JSON.stringify(result)}`).toBe(true);
  if (hasOutline) {
    expect(result.outlineColor, 'focus indicator should not be transparent').not.toBe('rgba(0, 0, 0, 0)');
  }
}

export async function expectNotObscured(locator: Locator): Promise<void> {
  const hit = await locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { visible: false, reason: 'zero-size' };
    const points = [
      [rect.left + rect.width / 2, rect.top + rect.height / 2],
      [rect.left + 4, rect.top + 4],
      [rect.right - 4, rect.bottom - 4],
    ];
    for (const [x, y] of points) {
      const target = document.elementFromPoint(x, y);
      if (target !== element && !element.contains(target)) {
        return { visible: false, reason: `covered at ${Math.round(x)},${Math.round(y)} by ${target?.tagName ?? 'outside viewport'}` };
      }
    }
    return { visible: true, reason: '' };
  });
  expect(hit.visible, `focused element is obscured: ${hit.reason}`).toBe(true);
}

export async function expectAccessibleName(locator: Locator, name: string | RegExp): Promise<void> {
  await expect(locator).toHaveAccessibleName(name);
}

export async function expectAccessibleDescription(locator: Locator, description: string | RegExp): Promise<void> {
  await expect(locator).toHaveAccessibleDescription(description);
}

export async function expectValidationAssociation(field: Locator, error: Locator): Promise<void> {
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  const fieldId = await field.getAttribute('id');
  const errorId = await error.getAttribute('id');
  expect(fieldId, 'invalid field needs an id').toBeTruthy();
  expect(errorId, 'error needs an id').toBeTruthy();
  const describedBy = (await field.getAttribute('aria-describedby')) ?? '';
  expect(describedBy.split(/\s+/), `#${fieldId} must reference #${errorId}`).toContain(errorId);
  await expect(error).toBeVisible();
  await expect(error).not.toHaveText('');
}

export async function expectStatusMessage(page: Page, text: string | RegExp): Promise<void> {
  const status = page.getByRole('status').filter({ hasText: text }).first();
  await expect(status).toBeVisible();
}

export async function expectDialogOpen(page: Page, name: string | RegExp): Promise<Locator> {
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  return dialog;
}

/**
 * Tabs forward from the current focus and asserts focus stays inside the
 * dialog. It does not prove every possible exit is absent; it is a bounded
 * check for the common Tab-escape regression.
 */
export async function expectModalFocusContained(page: Page, dialog: Locator, presses = 8): Promise<void> {
  for (let i = 0; i < presses; i++) {
    await page.keyboard.press('Tab');
    const state = await dialog.evaluate((element) => {
      const active = document.activeElement;
      return {
        inside: element.contains(active),
        tag: active?.tagName ?? 'NONE',
        focusableOutside: active instanceof HTMLElement
          && !element.contains(active)
          && active.matches('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      };
    });
    expect(state.focusableOutside, `focus reached a page control outside the dialog after ${i + 1} Tab press(es)`).toBe(false);
    expect(state.inside || state.tag === 'BODY' || state.tag === 'HTML', `unexpected focus target ${state.tag} after Tab`).toBe(true);
  }
}

export async function expectExpanded(trigger: Locator, expanded: boolean): Promise<void> {
  await expect(trigger).toHaveAttribute('aria-expanded', expanded ? 'true' : 'false');
}

export async function expectContentPreserved(locator: Locator, value: string): Promise<void> {
  await expect(locator).toHaveValue(value);
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'page should not scroll horizontally').toBeLessThanOrEqual(1);
}
