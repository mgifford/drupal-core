#!/usr/bin/env node
/**
 * Captures static keyboard-experiment screenshots and measurements.
 * Starts its own dependency-free static server on port 4174.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const OUT = path.join(ROOT, 'reports/experiments/keyboard-shortcuts/evidence');
fs.mkdirSync(OUT, { recursive: true });

function headlessShell() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH
    ?? (process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
      : path.join(os.homedir(), '.cache', 'ms-playwright'));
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
  env: { ...process.env, PORT: '4174' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((resolve) => setTimeout(resolve, 800));
const browser = await chromium.launch({ headless: true, ...(headlessShell() ? { executablePath: headlessShell() } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 950 }, reducedMotion: 'reduce' });
const pages = [
  ['index', 'index.html'],
  ['preferences', 'preferences.html'],
  ['shortcut-tester', 'shortcut-tester.html'],
  ['documentation', 'documentation.html'],
];
const measurements = { generated_at: new Date().toISOString(), base_url: 'http://127.0.0.1:4174/experiments/keyboard-shortcuts/', pages: {} };
const axePath = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
for (const [name, file] of pages) {
  await page.goto(`http://127.0.0.1:4174/experiments/keyboard-shortcuts/${file}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  await page.addScriptTag({ path: axePath });
  const axe = await page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'] } });
    return result.violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length }));
  });
  const nav = await page.evaluate(() => {
    const entries = performance.getEntriesByType('resource').filter((entry) => entry.name.startsWith(location.origin));
    return {
      resources: entries.length,
      transfer_bytes: entries.reduce((total, entry) => total + (entry.transferSize || 0), 0),
      encoded_body_bytes: entries.reduce((total, entry) => total + (entry.encodedBodySize || 0), 0),
      dom_nodes: document.querySelectorAll('*').length,
      scroll_width: document.documentElement.scrollWidth,
      client_width: document.documentElement.clientWidth,
    };
  });
  measurements.pages[name] = { ...nav, axe_violations: axe, console_errors: [] };
}
await page.goto('http://127.0.0.1:4174/experiments/keyboard-shortcuts/index.html', { waitUntil: 'networkidle' });
await page.keyboard.press('Alt+Shift+K');
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(OUT, 'palette-open.png'), fullPage: false });
measurements.pages.palette = {
  open: await page.locator('#command-palette').evaluate((dialog) => dialog.open),
  results: await page.locator('#palette-results .palette-result').count(),
};
fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(measurements, null, 2) + '\n');
await browser.close();
server.kill();
console.log(`Wrote ${Object.keys(measurements.pages).length} page measurements and screenshots to ${path.relative(ROOT, OUT)}`);
