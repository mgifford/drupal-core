#!/usr/bin/env node
/** Capture date-picker lab screenshots/measurements on a local static server. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const OUT = path.join(ROOT, 'reports/experiments/date-picker-lab/evidence');
fs.mkdirSync(OUT, { recursive: true });

function headlessShell() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH
    ?? (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright') : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!fs.existsSync(base)) return undefined;
  for (const revision of fs.readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-')).sort().reverse()) {
    for (const entry of fs.readdirSync(path.join(base, revision))) {
      const candidate = path.join(base, revision, entry, 'chrome-headless-shell');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const server = spawn(process.execPath, [path.join(ROOT, 'tests/playwright/scripts/serve-reports.mjs')], {
  env: { ...process.env, PORT: '4177' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((resolve) => setTimeout(resolve, 800));
const browser = await chromium.launch({ headless: true, ...(headlessShell() ? { executablePath: headlessShell() } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' });
const axePath = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
const measurements = { generated_at: new Date().toISOString(), url: 'http://127.0.0.1:4177/experiments/date-picker-lab/', states: {} };

async function scan(label) {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async (label) => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'] } });
    return {
      label,
      status: result.violations.length ? 'VIOLATIONS' : result.incomplete.length ? 'INCOMPLETE' : 'NO_VIOLATIONS',
      violations: result.violations.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.length })),
      incomplete: result.incomplete.map((item) => ({ id: item.id, impact: item.impact, nodes: item.nodes.length })),
      engine: result.testEngine?.version ?? null,
    };
  }, label);
}

await page.goto(`${measurements.url}`, { waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(OUT, 'default.png'), fullPage: true });
measurements.states.default = await scan('default');

await page.locator('#native-date').fill('1990-05-17');
await page.getByRole('button', { name: 'Check native date' }).click();
await page.locator('#seg-day').fill('31');
await page.locator('#seg-month').fill('02');
await page.locator('#seg-year').fill('2020');
await page.getByRole('button', { name: 'Check segmented date' }).click();
await page.screenshot({ path: path.join(OUT, 'error.png'), fullPage: true });
measurements.states.error = await scan('error');

await page.getByRole('button', { name: 'Choose date' }).click();
await page.screenshot({ path: path.join(OUT, 'calendar-open.png'), fullPage: false });
measurements.states.calendar = await scan('calendar');
await page.keyboard.press('Escape');

await page.emulateMedia({ forcedColors: 'active' });
await page.screenshot({ path: path.join(OUT, 'forced-colors.png'), fullPage: true });
measurements.states.forcedColors = await scan('forced-colors');
await page.emulateMedia({ forcedColors: 'none' });

await page.setViewportSize({ width: 320, height: 900 });
await page.screenshot({ path: path.join(OUT, 'narrow.png'), fullPage: true });
measurements.states.narrow = await scan('narrow');

measurements.scroll_width = await page.evaluate(() => document.documentElement.scrollWidth);
measurements.client_width = await page.evaluate(() => document.documentElement.clientWidth);
fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(measurements, null, 2) + '\n');
await browser.close();
server.kill();
console.log(`Wrote date-picker evidence to ${path.relative(ROOT, OUT)}`);
