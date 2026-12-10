#!/usr/bin/env node
/**
 * Screenshots and resource measurements for the contextual alt text prototype.
 * Run from the repository root:
 *   node tests/playwright/scripts/contextual-alt-text-evidence.mjs
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const BASE = 'http://127.0.0.1:4181/experiments/contextual-alt-text/';
const OUT = path.join(ROOT, 'reports/experiments/contextual-alt-text/evidence');
const AXE = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];
const PORT = 4181;

function headlessShell() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? (process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
    : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!fs.existsSync(base)) return undefined;
  const revisions = fs.readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()));
  for (const revision of revisions) {
    const directory = path.join(base, revision);
    for (const entry of fs.readdirSync(directory)) {
      const candidate = path.join(directory, entry, 'chrome-headless-shell');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const fileSize = (file) => fs.statSync(path.join(ROOT, file)).size;
fs.mkdirSync(OUT, { recursive: true });

const server = spawn(process.execPath, [path.join(HERE, 'serve-reports.mjs')], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('static server did not start')), 10000);
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('Serving')) {
      clearTimeout(timer);
      resolve();
    }
  });
  server.on('error', reject);
});

const browser = await chromium.launch({ headless: true, executablePath: headlessShell() });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const consoleErrors = [];
page.on('pageerror', (error) => consoleErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
await page.goto(BASE);
await page.evaluate(() => window.localStorage.clear());
await page.reload();
await page.waitForTimeout(250);
await page.locator('#workspace').scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(OUT, 'initial-review.png') });

const initial = await page.evaluate(() => ({
  dom_nodes: document.querySelectorAll('*').length,
  outline_links: document.querySelectorAll('#outline-list a').length,
  page_height: document.documentElement.scrollHeight,
  metrics: window.contextualAltTextMetrics,
  resources: performance.getEntriesByType('resource').map((entry) => ({
    name: entry.name.split('/').pop(),
    transfer_size: entry.transferSize,
    decoded_body_size: entry.decodedBodySize,
  })),
}));

await page.getByLabel('Provide contextual alternative text').check();
await page.locator('#occurrence-alt').fill('A protected cycling lane separated from motor traffic by bollards.');
await page.locator('#reviewed').check();
await page.locator('#section-occurrence').scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(OUT, 'contextual.png') });

await page.getByLabel('Decorative use').check();
await page.locator('#occurrence-state').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, 'decorative.png') });

await page.getByLabel('Cycling infrastructure').check();
await page.check('input[name="preview-source"][value="shared"]');
await page.locator('#preview-media').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, 'shared-default.png') });

await page.check('input[name="preview-source"][value="contextual"]');
await page.locator('a[data-section-id="section-checker"]').click();
await page.locator('#section-checker').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(OUT, 'checker.png') });

await page.getByLabel('Dark', { exact: true }).check();
await page.locator('#occurrence-state').scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(OUT, 'dark.png') });

await page.getByLabel('Right to left').check();
await page.screenshot({ path: path.join(OUT, 'rtl.png') });

await page.addScriptTag({ path: AXE });
const axe = await page.evaluate(async (tags) => {
  const result = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
  return result.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.length,
  }));
}, AXE_TAGS);

await page.setViewportSize({ width: 320, height: 800 });
await page.goto(BASE);
await page.evaluate(() => window.localStorage.clear());
await page.reload();
await page.locator('#occurrence-outline').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(OUT, 'narrow-320.png') });
const narrow = await page.evaluate(() => ({
  viewport: window.innerWidth,
  scroll_width: document.documentElement.scrollWidth,
  client_width: document.documentElement.clientWidth,
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));

const measurements = {
  schema_version: 1,
  generated_at: new Date().toISOString(),
  page: 'reports/experiments/contextual-alt-text/index.html',
  method: 'One headless Chromium run at 1280x1000 and 320x800. File sizes are bytes on disk; resource transfer sizes come from the Performance API. Human task time and assistive-technology results are NOT_RUN.',
  browser: { version: browser.version(), viewport: { width: 1280, height: 1000 } },
  assets: {
    html_bytes: fileSize('reports/experiments/contextual-alt-text/index.html'),
    base_css_bytes: fileSize('reports/experiments/form-outline/form-outline.css'),
    local_css_bytes: fileSize('reports/experiments/contextual-alt-text/contextual-alt-text.css'),
    js_bytes: fileSize('reports/experiments/contextual-alt-text/contextual-alt-text.js'),
    svg_bytes: ['street-scene.svg', 'courtyard.svg', 'transit-map.svg']
      .map((name) => fileSize(`reports/experiments/contextual-alt-text/assets/${name}`))
      .reduce((sum, bytes) => sum + bytes, 0),
    total_bytes: fileSize('reports/experiments/contextual-alt-text/index.html')
      + fileSize('reports/experiments/form-outline/form-outline.css')
      + fileSize('reports/experiments/contextual-alt-text/contextual-alt-text.css')
      + fileSize('reports/experiments/contextual-alt-text/contextual-alt-text.js')
      + ['street-scene.svg', 'courtyard.svg', 'transit-map.svg']
        .map((name) => fileSize(`reports/experiments/contextual-alt-text/assets/${name}`))
        .reduce((sum, bytes) => sum + bytes, 0),
  },
  initial,
  axe: { tags: AXE_TAGS, violations: axe, critical_or_serious: axe.filter((v) => ['critical', 'serious'].includes(v.impact)) },
  narrow_viewport: narrow,
  console_errors: consoleErrors,
};
fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(measurements, null, 2) + '\n');

console.log(JSON.stringify({
  total_bytes: measurements.assets.total_bytes,
  initial_ms: initial.metrics?.init_ms,
  dom_nodes: initial.dom_nodes,
  outline_links: initial.outline_links,
  axe: axe.length,
  console_errors: consoleErrors.length,
  screenshots: fs.readdirSync(OUT).filter((name) => name.endsWith('.png')).sort(),
}, null, 2));

await browser.close();
server.kill('SIGTERM');
