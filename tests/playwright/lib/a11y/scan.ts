/**
 * axe-core checkpoint helper with explicit statuses.
 *
 * It injects axe-core directly so it works with the repository's existing
 * dependency set. A no-violation result is not a conformance claim, and an
 * incomplete scan is never reported as clean.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, type Page, type TestInfo } from '@playwright/test';

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];
const AXE_PATH = path.resolve(__dirname, '../../../../node_modules/axe-core/axe.min.js');

export type ScanStatus = 'NO_VIOLATIONS' | 'VIOLATIONS' | 'INCOMPLETE' | 'FAILED' | 'INVALID_SETUP' | 'TIMEOUT' | 'NOT_RUN';

export interface ScanResult {
  status: ScanStatus;
  label: string;
  url: string;
  violations: Array<{ id: string; impact: string | null; help: string; nodes: number }>;
  incomplete: Array<{ id: string; impact: string | null; help: string; nodes: number }>;
  engine: string | null;
  error: string | null;
}

export interface ScanOptions {
  /** If true, incomplete results are recorded but do not fail the helper. */
  allowIncomplete?: boolean;
  /** Only fail critical/serious violations; still returns all findings. */
  blockingOnly?: boolean;
  /** Rules to disable for a documented reason, e.g. color-contrast under forced colors. */
  disableRules?: string[];
  /** Known, reviewed violation IDs to record without failing this checkpoint. */
  allowViolations?: string[];
}

export async function scanState(page: Page, testInfo: TestInfo, label: string, options: ScanOptions = {}): Promise<ScanResult> {
  const url = page.url();
  const result: ScanResult = { status: 'NOT_RUN', label, url, violations: [], incomplete: [], engine: null, error: null };
  try {
    if (!fs.existsSync(AXE_PATH)) {
      throw new Error(`axe-core was not found at ${AXE_PATH}`);
    }
    if (!await page.evaluate(() => Boolean((window as unknown as { axe?: unknown }).axe))) {
      await page.addScriptTag({ path: AXE_PATH });
    }
    const raw = await page.evaluate(async ({ tags, disabled }) => {
      // @ts-expect-error injected by axe.min.js.
      const axe = window.axe;
      const rules = Object.fromEntries(disabled.map((id) => [id, { enabled: false }]));
      const output = await axe.run(document, { runOnly: { type: 'tag', values: tags }, rules });
      const simplify = (items: Array<{ id: string; impact: string | null; help: string; nodes: unknown[] }>) =>
        items.map((item) => ({ id: item.id, impact: item.impact, help: item.help, nodes: item.nodes.length }));
      return {
        violations: simplify(output.violations),
        incomplete: simplify(output.incomplete),
        engine: output.testEngine?.version ?? null,
        raw: output,
      };
    }, { tags: AXE_TAGS, disabled: options.disableRules ?? [] });
    result.violations = raw.violations;
    result.incomplete = raw.incomplete;
    result.engine = raw.engine;
    result.status = raw.violations.length > 0 ? 'VIOLATIONS' : raw.incomplete.length > 0 ? 'INCOMPLETE' : 'NO_VIOLATIONS';
    if (options.disableRules?.length) {
      testInfo.annotations.push({ type: 'axe-rules-disabled', description: `${label}: ${options.disableRules.join(', ')}` });
    }
    const jsonPath = testInfo.outputPath(`axe-${label}.json`);
    fs.writeFileSync(jsonPath, JSON.stringify(raw.raw, null, 2));
    await testInfo.attach(`axe-${label}.json`, { path: jsonPath, contentType: 'application/json' });
    testInfo.annotations.push({
      type: 'axe-checkpoint',
      description: `${label}: ${result.status}; ${result.violations.length} violation(s), ${result.incomplete.length} incomplete; axe-core ${result.engine ?? 'unknown'}`,
    });
    const known = new Set(options.allowViolations ?? []);
    const unexpected = result.violations.filter((item) => !known.has(item.id));
    if (known.size) {
      const observed = result.violations.filter((item) => known.has(item.id)).map((item) => item.id);
      if (observed.length) testInfo.annotations.push({ type: 'known-axe-finding', description: `${label}: ${observed.join(', ')}` });
    }
    if (unexpected.length) {
      const blocking = unexpected.filter((item) => item.impact === 'critical' || item.impact === 'serious');
      if (!options.blockingOnly || blocking.length) {
        expect.soft(unexpected, `unexpected axe violations at ${label}`).toEqual([]);
      }
    }
    if (result.status === 'INCOMPLETE' && !options.allowIncomplete) {
      expect.soft(result.incomplete, `axe returned incomplete results at ${label}; treat as not evaluated`).toEqual([]);
    }
    return result;
  }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    result.status = /timeout/i.test(message) ? 'TIMEOUT' : /axe-core was not found|Cannot find module/.test(message) ? 'INVALID_SETUP' : 'FAILED';
    result.error = message;
    const errorPath = testInfo.outputPath(`axe-${label}-error.txt`);
    fs.writeFileSync(errorPath, result.error);
    await testInfo.attach(`axe-${label}-error.txt`, { path: errorPath, contentType: 'text/plain' });
    testInfo.annotations.push({ type: 'axe-error', description: `${label}: ${result.error}` });
    // A scanner execution failure is never a pass.
    expect(result.error, `axe checkpoint "${label}" failed to execute`).toBeNull();
    return result;
  }
}

export async function expectNoViolations(result: ScanResult): Promise<void> {
  expect(['NO_VIOLATIONS'], `axe checkpoint ${result.label} was ${result.status}`).toContain(result.status);
  expect(result.violations, `axe violations at ${result.label}`).toEqual([]);
}
