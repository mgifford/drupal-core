/** Record a task/state checkpoint without confusing it with conformance. */
import fs from 'node:fs';
import type { Page, TestInfo } from '@playwright/test';

export interface StateRecord {
  task_id: string;
  state_id: string;
  label: string;
  url: string;
  title: string;
  active_element: { tag: string; id: string | null; role: string | null; name: string | null };
  viewport: { width: number; height: number } | null;
  screenshot: string | null;
  aria_snapshot: string | null;
}

export async function annotateTask(testInfo: TestInfo, taskId: string, stateId: string, method = 'automated'): Promise<void> {
  testInfo.annotations.push({ type: 'task', description: taskId });
  testInfo.annotations.push({ type: 'state', description: stateId });
  testInfo.annotations.push({ type: 'evaluation-method', description: method });
}

export async function recordState(page: Page, testInfo: TestInfo, taskId: string, stateId: string, label: string): Promise<StateRecord> {
  const active = await page.evaluate(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement)) return { tag: 'NONE', id: null, role: null, name: null };
    const id = element.id || null;
    const role = element.getAttribute('role');
    const name = element.getAttribute('aria-label')
      ?? element.getAttribute('aria-labelledby')
      ?? element.textContent?.trim().slice(0, 120)
      ?? null;
    return { tag: element.tagName.toLowerCase(), id, role, name };
  });
  const viewport = page.viewportSize();
  let aria: string | null = null;
  try {
    aria = await page.locator('body').ariaSnapshot();
  }
  catch {
    aria = null;
  }
  const screenshot = `state-${taskId.replace(/[^a-z0-9]+/gi, '-')}-${stateId}-${Date.now()}.png`;
  await page.screenshot({ path: testInfo.outputPath(screenshot), fullPage: false });
  const record: StateRecord = {
    task_id: taskId,
    state_id: stateId,
    label,
    url: page.url(),
    title: await page.title(),
    active_element: active,
    viewport,
    screenshot,
    aria_snapshot: aria,
  };
  const statePath = testInfo.outputPath(`state-${taskId}-${stateId}.json`);
  fs.writeFileSync(statePath, JSON.stringify(record, null, 2));
  await testInfo.attach(`state-${taskId}-${stateId}.json`, { path: statePath, contentType: 'application/json' });
  if (aria) {
    const ariaPath = testInfo.outputPath(`aria-${taskId}-${stateId}.txt`);
    fs.writeFileSync(ariaPath, aria);
    await testInfo.attach(`aria-${taskId}-${stateId}.txt`, { path: ariaPath, contentType: 'text/plain' });
  }
  const focusPath = testInfo.outputPath(`focus-${taskId}-${stateId}.json`);
  fs.writeFileSync(focusPath, JSON.stringify(active, null, 2));
  await testInfo.attach(`focus-${taskId}-${stateId}.json`, { path: focusPath, contentType: 'application/json' });
  return record;
}
