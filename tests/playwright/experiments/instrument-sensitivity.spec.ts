/**
 * Monitoring-instrument sensitivity checks for the Form Outline fixture.
 *
 * The question here is not "does the fixture work" but "can this scenario tell
 * a working implementation from a broken one". Each test serves the same
 * published page with one deliberate defect injected at request time, runs the
 * Form Outline error-recovery scenario, and records which detectors raised a
 * signal.
 *
 * A detector signal means "this check failed or flagged a problem". In the
 * unmodified fixture every signal must stay quiet. Under a known defect the
 * detectors that are supposed to catch it must raise a signal, and the
 * detectors that are blind to it must stay quiet. A check that stays quiet
 * under a defect it claims to cover is a measured sensitivity gap.
 *
 * This validates the measuring instrument. It is not an observation about
 * Drupal, and a controlled defect is not a Drupal regression.
 *
 * Results are written to
 * reports/experiments/form-outline/evidence/instrument-sensitivity.json.
 */
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const PAGE = '/experiments/form-outline/';
const SCRIPT = 'form-outline.js';
const AXE = path.resolve(__dirname, '../../../node_modules/axe-core/axe.min.js');
const OUT = path.resolve(
  __dirname,
  '../../../reports/experiments/form-outline/evidence/instrument-sensitivity.json',
);

type DetectorId =
  | 'scenario-focus'
  | 'scenario-error-visible'
  | 'scenario-error-association'
  | 'scenario-accessible-name'
  | 'axe-label';

type DefectId =
  | 'none'
  | 'error-not-associated'
  | 'focus-not-restored'
  | 'label-removed'
  | 'error-not-shown';

interface Defect {
  id: DefectId;
  summary: string;
  target: 'html' | 'script' | null;
  from: string;
  to: string;
  /** Detectors that must raise a signal for this known defect. */
  expectSignals: DetectorId[];
  /** Detectors that are blind to this defect; they must stay quiet. */
  expectQuiet: DetectorId[];
  limitation?: string;
}

interface Observation {
  detector: DetectorId;
  question: string;
  signal: boolean;
  detail: string;
}

interface Result {
  defect: DefectId;
  summary: string;
  expected_signals: DetectorId[];
  expected_quiet: DetectorId[];
  observations: Observation[];
  missed: DetectorId[];
  unruly: DetectorId[];
  detection: 'BASELINE_OK' | 'DETECTED' | 'NOT_DETECTED' | 'INCONCLUSIVE';
  execution_status: 'PASS' | 'FAIL' | 'INCONCLUSIVE' | 'INFRASTRUCTURE_ERROR';
  limitation?: string;
  error?: string;
}

const results: Result[] = [];
let browserLabel = 'unknown';
let axeLabel = 'unknown';
let playwrightLabel = 'unknown';

try {
  // The spec runs from the tests/playwright package, where this is installed.
  playwrightLabel = require('@playwright/test/package.json').version;
}
catch {
  playwrightLabel = 'unknown';
}

const DEFECTS: Defect[] = [
  {
    id: 'none',
    summary: 'Unmodified published fixture (known good).',
    target: null,
    from: '',
    to: '',
    expectSignals: [],
    expectQuiet: [
      'scenario-focus',
      'scenario-error-visible',
      'scenario-error-association',
      'scenario-accessible-name',
      'axe-label',
    ],
  },
  {
    id: 'error-not-associated',
    summary:
      'The error text is shown and aria-invalid is set, but the field never gains aria-describedby pointing at the error.',
    target: 'script',
    from: 'addDescribedBy(field, error.id);',
    to: '/* sensitivity defect: error association removed */',
    expectSignals: ['scenario-error-association'],
    expectQuiet: [
      'scenario-focus',
      'scenario-error-visible',
      'scenario-accessible-name',
      'axe-label',
    ],
    limitation:
      'axe-core has no rule for a missing description on an existing error. The pre-pilot scenario, which checked only focus and visibility, was blind to this defect; that gap is why the accessible-description check was added.',
  },
  {
    id: 'focus-not-restored',
    summary:
      'Selecting the error from the summary no longer moves focus to the affected field.',
    target: 'script',
    from: 'focusable.focus({ preventScroll: true });',
    to: '/* sensitivity defect: focus not moved */',
    expectSignals: ['scenario-focus'],
    expectQuiet: [
      'scenario-error-visible',
      'scenario-error-association',
      'scenario-accessible-name',
      'axe-label',
    ],
  },
  {
    id: 'label-removed',
    summary: 'The visible label element is removed from the alternative text field.',
    target: 'html',
    from:
      '<label for="alt-text">Alternative text <span class="form-required" aria-hidden="true">*</span></label>',
    to: '<!-- sensitivity defect: label removed -->',
    expectSignals: ['axe-label', 'scenario-accessible-name'],
    expectQuiet: [
      'scenario-focus',
      'scenario-error-visible',
      'scenario-error-association',
    ],
    limitation:
      'The text field can still be operated by keyboard, so the interaction parts of the scenario still pass. Only the naming checks catch it.',
  },
  {
    id: 'error-not-shown',
    summary:
      'The error text and association exist in the DOM, but the error element stays hidden.',
    target: 'script',
    from: 'error.hidden = false;',
    to: '/* sensitivity defect: error left hidden */',
    expectSignals: ['scenario-error-visible'],
    expectQuiet: ['scenario-focus', 'scenario-error-association', 'scenario-accessible-name'],
    limitation:
      'Text referenced by aria-describedby can still be exposed when it is visually hidden, so the accessible description alone does not prove the error is visible. axe-core has no rule for this either.',
  },
];

async function injectDefect(page: Page, defect: Defect): Promise<void> {
  if (!defect.target) {
    return;
  }
  const pattern = defect.target === 'script' ? `**/${SCRIPT}` : `**/experiments/form-outline/`;
  await page.route(pattern, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (!body.includes(defect.from)) {
      throw new Error(
        `Sensitivity defect "${defect.id}" could not be applied: the anchor text was not found in ${route.request().url()}.`,
      );
    }
    await route.fulfill({ response, body: body.replace(defect.from, defect.to) });
  });
}

/** True when the assertion passes. */
async function assertionPasses(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return true;
  }
  catch {
    return false;
  }
}

async function axeLabelSignal(page: Page): Promise<{ signal: boolean; detail: string }> {
  if (!fs.existsSync(AXE)) {
    throw new Error(`axe-core was not found at ${AXE}`);
  }
  await page.addScriptTag({ path: AXE });
  const run = await page.evaluate(async () => {
    // @ts-expect-error axe is injected at runtime.
    const result = await window.axe.run(document, {
      runOnly: { type: 'rule', values: ['label'] },
    });
    return {
      // @ts-expect-error axe is injected at runtime.
      version: window.axe.version,
      // @ts-expect-error axe is injected at runtime.
      violations: result.violations.map((v: { id: string }) => v.id),
    };
  });
  axeLabel = run.version;
  return {
    signal: run.violations.includes('label'),
    detail: run.violations.length
      ? `axe violations: ${run.violations.join(', ')}`
      : 'axe reported no label violation',
  };
}

async function observe(page: Page): Promise<Observation[]> {
  const field = page.locator('#alt-text');
  const error = page.locator('#alt-text-error');
  const observations: Observation[] = [];

  const focused = await assertionPasses(() => expect(field).toBeFocused({ timeout: 1500 }));
  observations.push({
    detector: 'scenario-focus',
    question: 'does focus land on the affected field after selecting the error-summary link?',
    signal: !focused,
    detail: 'existing scenario assertion',
  });

  const errorVisible = await assertionPasses(() => expect(error).toBeVisible({ timeout: 1500 }));
  observations.push({
    detector: 'scenario-error-visible',
    question: 'is the inline error message visible?',
    signal: !errorVisible,
    detail: 'existing scenario assertion',
  });

  const described = await assertionPasses(() =>
    expect(field).toHaveAccessibleDescription(/Alternative text is required/, { timeout: 1500 }),
  );
  observations.push({
    detector: 'scenario-error-association',
    question: 'does the computed accessible description include the error message?',
    signal: !described,
    detail: 'strengthened assertion added by this pilot',
  });

  const named = await assertionPasses(() =>
    expect(field).toHaveAccessibleName(/Alternative text/, { timeout: 1500 }),
  );
  observations.push({
    detector: 'scenario-accessible-name',
    question: 'does the field still have an accessible name?',
    signal: !named,
    detail: 'strengthened assertion added by this pilot',
  });

  const axe = await axeLabelSignal(page);
  observations.push({
    detector: 'axe-label',
    question: 'does the axe-core "label" rule flag the field?',
    signal: axe.signal,
    detail: axe.detail,
  });

  return observations;
}

async function runScenario(page: Page): Promise<void> {
  await page.goto(PAGE);
  await page.getByRole('button', { name: 'Simulate validation errors' }).click();
  const summary = page.locator('#error-summary');
  await expect(summary).toBeVisible();
  await summary.getByRole('link', { name: /Alternative text/ }).click();
  await expect(page.locator('#alt-text')).toBeVisible();
}

async function checkDefect(page: Page, defect: Defect): Promise<Result> {
  const base: Result = {
    defect: defect.id,
    summary: defect.summary,
    expected_signals: defect.expectSignals,
    expected_quiet: defect.expectQuiet,
    observations: [],
    missed: [],
    unruly: [],
    detection: 'INCONCLUSIVE',
    execution_status: 'INCONCLUSIVE',
    limitation: defect.limitation,
  };

  try {
    await injectDefect(page, defect);
    await runScenario(page);
    browserLabel = await page.evaluate(() => navigator.userAgent);
    base.observations = await observe(page);

    const signalled = new Set(base.observations.filter((o) => o.signal).map((o) => o.detector));
    base.missed = defect.expectSignals.filter((detector) => !signalled.has(detector));
    base.unruly = defect.expectQuiet.filter((detector) => signalled.has(detector));

    if (defect.id === 'none') {
      base.detection = base.unruly.length === 0 ? 'BASELINE_OK' : 'INCONCLUSIVE';
      base.execution_status = base.unruly.length === 0 ? 'PASS' : 'FAIL';
    }
    else {
      base.detection = base.missed.length === 0 && base.unruly.length === 0 ? 'DETECTED' : 'NOT_DETECTED';
      base.execution_status = base.detection === 'DETECTED' ? 'PASS' : 'FAIL';
    }
  }
  catch (error) {
    base.execution_status = 'INFRASTRUCTURE_ERROR';
    base.detection = 'INCONCLUSIVE';
    base.error = error instanceof Error ? error.message : String(error);
  }

  return base;
}

test.describe.configure({ mode: 'serial' });

test.afterAll(() => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const payload = {
    schema: 'observatory.instrument-sensitivity/1',
    generated_at: new Date().toISOString(),
    fixture: {
      page: PAGE,
      source: 'reports/experiments/form-outline/',
      known_good: 'the published fixture, unmodified',
      known_defective: 'the same page and script served with one injected defect per case',
      scenario: 'Form Outline: Find an error in a collapsed section',
    },
    tools: {
      playwright: playwrightLabel,
      axe: axeLabel,
      browser_user_agent: browserLabel,
    },
    limits: [
      'This validates the measuring instrument against a controlled fixture. It is not an upstream Drupal observation.',
      'The form outline fixture is synthetic and is not Drupal core, a contributed module or a distribution.',
      'Only one scenario (form error association and error navigation) is covered.',
      'axe-core cannot detect a missing error association; that detector is DOM and accessibility-tree based.',
      'A missing dependency, timeout or failed navigation is reported as INFRASTRUCTURE_ERROR, never as detection.',
      'browser_user_agent is Playwright\'s emulated Desktop Chrome user agent, not the host operating system.',
    ],
    results,
  };
  fs.writeFileSync(OUT, `${JSON.stringify(payload, null, 2)}\n`);
});

for (const defect of DEFECTS) {
  test(`instrument sensitivity: ${defect.id}`, async ({ page }) => {
    const result = await checkDefect(page, defect);
    results.push(result);

    expect(
      result.execution_status,
      `${defect.id}: scenario did not run (${result.error ?? 'unknown error'}). A failed run is not detection.`,
    ).not.toBe('INFRASTRUCTURE_ERROR');
    expect(
      result.missed,
      `${defect.id}: expected detectors stayed quiet: ${result.missed.join(', ')}`,
    ).toEqual([]);
    expect(
      result.unruly,
      `${defect.id}: detectors fired outside the documented matrix: ${result.unruly.join(', ')}`,
    ).toEqual([]);
  });
}
