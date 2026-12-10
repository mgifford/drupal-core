#!/usr/bin/env node
/** Capture pinned component evidence for GOV.UK and Duet on the local server. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const OUT = path.join(ROOT, 'reports/components/date-picker/evidence');
const GOVUK_DIR = path.join(OUT, 'govuk-date-input', '6.6.0');
const DUET_DIR = path.join(OUT, 'duet-date-picker', '1.4.0');
const USWDS_DIR = path.join(OUT, 'uswds-date-picker', '3.14.0');
for (const directory of [OUT, GOVUK_DIR, DUET_DIR, USWDS_DIR]) fs.mkdirSync(directory, { recursive: true });
function headlessShell() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright') : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!fs.existsSync(base)) return undefined;
  for (const revision of fs.readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-')).sort().reverse()) {
    for (const entry of fs.readdirSync(path.join(base, revision))) {
      const candidate = path.join(base, revision, entry, 'chrome-headless-shell');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}
const server = spawn(process.execPath, [path.join(ROOT, 'tests/playwright/scripts/serve-reports.mjs')], { env: { ...process.env, PORT: '4181' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve) => setTimeout(resolve, 800));
const browser = await chromium.launch({ headless: true, ...(headlessShell() ? { executablePath: headlessShell() } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' });
const axePath = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
const result = { generated_at: new Date().toISOString(), base_url: 'http://127.0.0.1:4181/components/date-picker/implementations/', implementations: {} };

async function scan() {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const output = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'] } });
    return { status: output.violations.length ? 'VIOLATIONS' : output.incomplete.length ? 'INCOMPLETE' : 'NO_VIOLATIONS', violations: output.violations.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.length })), incomplete: output.incomplete.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.length })), engine: output.testEngine.version };
  });
}

await page.goto('http://127.0.0.1:4181/components/date-picker/implementations/govuk.html', { waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(GOVUK_DIR, 'initial.png'), fullPage: true });
const govuk = { version: '6.6.0', states: {} };
govuk.states.initial = await scan();
await page.locator('#dob-day').fill('31');
await page.locator('#dob-month').fill('02');
await page.locator('#dob-year').fill('2020');
await page.getByRole('button', { name: 'Check date' }).click();
await page.screenshot({ path: path.join(GOVUK_DIR, 'error.png'), fullPage: true });
govuk.states.error = await scan();
govuk.scroll_width = await page.evaluate(() => document.documentElement.scrollWidth);
govuk.client_width = await page.evaluate(() => document.documentElement.clientWidth);
result.implementations['govuk-date-input'] = govuk;

await page.goto('http://127.0.0.1:4181/components/date-picker/implementations/duet.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.locator('duet-date-picker input.duet-date__input').fill('2026-12-15');
await page.screenshot({ path: path.join(DUET_DIR, 'value.png'), fullPage: true });
const duet = { version: '1.4.0', states: {} };
duet.states.value = await scan();
await page.locator('duet-date-picker button.duet-date__toggle').click();
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(DUET_DIR, 'calendar.png'), fullPage: true });
duet.states.calendar = await scan();
duet.known_findings = [{
  id: 'color-contrast',
  note: 'Default theme calendar month/year/weekday labels are #afafaf on #ffffff (2.19:1). Upstream repository archived; no local theme override.',
  nodes: duet.states.calendar.violations.find((item) => item.id === 'color-contrast')?.nodes ?? null,
}];
duet.scroll_width = await page.evaluate(() => document.documentElement.scrollWidth);
duet.client_width = await page.evaluate(() => document.documentElement.clientWidth);
result.implementations['duet-date-picker'] = duet;


await page.goto('http://127.0.0.1:4181/components/date-picker/implementations/uswds.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
const uswds = { version: '3.14.0', states: {} };
await page.screenshot({ path: path.join(USWDS_DIR, 'initial.png'), fullPage: true });
uswds.states.initial = await scan();
await page.locator('#course-date').fill('12/15/2026');
await page.getByRole('button', { name: 'Check date' }).click();
await page.getByRole('button', { name: 'Toggle calendar' }).click();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(USWDS_DIR, 'calendar.png'), fullPage: false });
uswds.states.calendar = await scan();
uswds.known_findings = [{
  id: 'aria-allowed-attr',
  note: 'USWDS 3.14.0 calendar day buttons use aria-selected, which is not allowed on a button; see evidence state.',
  nodes: uswds.states.calendar.violations.find((item) => item.id === 'aria-allowed-attr')?.nodes ?? null,
}];
uswds.scroll_width = await page.evaluate(() => document.documentElement.scrollWidth);
uswds.client_width = await page.evaluate(() => document.documentElement.clientWidth);
result.implementations['uswds-date-picker'] = uswds;
fs.writeFileSync(path.join(USWDS_DIR, 'measurements.json'), JSON.stringify({ implementation: 'uswds-date-picker', version: '3.14.0', generated_at: result.generated_at, states: uswds.states, scroll_width: uswds.scroll_width, client_width: uswds.client_width }, null, 2) + '\n');

fs.writeFileSync(path.join(GOVUK_DIR, 'measurements.json'), JSON.stringify({ implementation: 'govuk-date-input', version: '6.6.0', generated_at: result.generated_at, states: result.implementations['govuk-date-input'].states, scroll_width: result.implementations['govuk-date-input'].scroll_width, client_width: result.implementations['govuk-date-input'].client_width }, null, 2) + '\n');
fs.writeFileSync(path.join(DUET_DIR, 'measurements.json'), JSON.stringify({ implementation: 'duet-date-picker', version: '1.4.0', generated_at: result.generated_at, states: result.implementations['duet-date-picker'].states, known_findings: result.implementations['duet-date-picker'].known_findings, scroll_width: result.implementations['duet-date-picker'].scroll_width, client_width: result.implementations['duet-date-picker'].client_width }, null, 2) + '\n');
fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(result, null, 2) + '\n');
await browser.close();
server.kill();
console.log(`Wrote component evidence to ${path.relative(ROOT, OUT)}`);
