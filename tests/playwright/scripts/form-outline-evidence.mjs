#!/usr/bin/env node
/**
 * Generates screenshots and resource measurements for the static Form Outline
 * experiment. Run from the repository root:
 *
 *   node tests/playwright/scripts/form-outline-evidence.mjs
 *
 * Uses the repository's Playwright install. No Drupal site or network needed.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const PAGE = 'http://127.0.0.1:4174/experiments/form-outline/';
const OUT = path.join(ROOT, 'reports/experiments/form-outline/evidence');
const PORT = 4174;
const AXE = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];

function localHeadlessShell() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? (process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
    : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!fs.existsSync(base)) return undefined;
  const revisions = fs.readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()));
  for (const revision of revisions) {
    const dir = path.join(base, revision);
    for (const entry of fs.readdirSync(dir)) {
      const candidate = path.join(dir, entry, 'chrome-headless-shell');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const fileSize = (file) => fs.statSync(path.join(ROOT, file)).size;

fs.mkdirSync(OUT, { recursive: true });

// Serve the published pages over HTTP. file:// hides resource timings and
// makes axe's stylesheet access fail with a CORS error.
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

const browser = await chromium.launch({ headless: true, executablePath: localHeadlessShell() });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, colorScheme: 'light' });
const page = await context.newPage();
const consoleErrors = [];
page.on('pageerror', (error) => consoleErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});

await page.goto(PAGE);
await page.evaluate(() => window.localStorage.clear());
await page.reload();
await page.waitForTimeout(250);
await page.locator('#workspace').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(OUT, 'outline-on.png') });

const initial = await page.evaluate(() => ({
  dom_nodes: document.querySelectorAll('*').length,
  section_count: document.querySelectorAll('[data-outline-section]').length,
  outline_links: document.querySelectorAll('#outline-list a').length,
  page_height: document.documentElement.scrollHeight,
  metrics: window.formOutlineMetrics,
  resources: performance.getEntriesByType('resource').map((entry) => ({
    name: entry.name.split('/').pop(),
    transfer_size: entry.transferSize,
    decoded_body_size: entry.decodedBodySize,
  })),
}));

await page.getByLabel('Show form outline').uncheck();
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(OUT, 'outline-off.png') });
await page.getByLabel('Show form outline').check();

await page.getByRole('button', { name: 'Simulate validation errors' }).click();
await page.getByRole('button', { name: 'Collapse all sections' }).click();
await page.locator('#error-summary').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(OUT, 'errors-collapsed.png') });

await page.getByRole('button', { name: 'Expand all sections' }).click();
await page.getByLabel('Dark', { exact: true }).check();
await page.waitForTimeout(200);
await page.locator('#workspace').scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(OUT, 'dark.png') });

await page.getByLabel('Right to left').check();
await page.waitForTimeout(200);
await page.screenshot({ path: path.join(OUT, 'rtl.png') });

await page.getByLabel('Show form outline').check();
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('a[data-section-id="section-media"]').click();
await page.waitForTimeout(500);
const withOutlineScroll = await page.evaluate(() => window.scrollY);

await page.getByLabel('Show form outline').uncheck();
await page.evaluate(() => document.getElementById('alt-text').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(400);
const withoutOutlineProgrammaticScroll = await page.evaluate(() => window.scrollY);

await page.getByLabel('Show form outline').check();
await page.getByRole('button', { name: 'Add component' }).click();
const afterAdd = await page.evaluate(() => window.formOutlineMetrics);
await page.locator('#component-new-4').getByRole('button', { name: 'Remove' }).click();
const afterRemove = await page.evaluate(() => window.formOutlineMetrics);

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
await page.goto(PAGE);
await page.evaluate(() => window.localStorage.clear());
await page.reload();
await page.locator('#form-outline').scrollIntoViewIfNeeded();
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
  page: 'reports/experiments/form-outline/index.html',
  method: 'One headless Chromium run at 1280x1000 and 320x800. File sizes are bytes on disk; resource transfer sizes are the browser Performance API values. The page displays four local evidence screenshots, so document + CSS + JS + images are counted; these are documentation assets, not production UI. Task-completion time, keyboard interaction counts and human navigation errors are NOT_RUN; see PERFORMANCE.md.',
  browser: {
    version: browser.version(),
    viewport: { width: 1280, height: 1000 },
  },
  assets: {
    html_bytes: fileSize('reports/experiments/form-outline/index.html'),
    css_bytes: fileSize('reports/experiments/form-outline/form-outline.css'),
    js_bytes: fileSize('reports/experiments/form-outline/form-outline.js'),
    total_bytes: fileSize('reports/experiments/form-outline/index.html')
      + fileSize('reports/experiments/form-outline/form-outline.css')
      + fileSize('reports/experiments/form-outline/form-outline.js'),
  },
  network_requests: initial.resources.length + 1,
  resource_transfer_bytes: initial.resources.reduce((total, resource) => total + (resource.transfer_size || 0), 0),
  initial,
  interaction_proxies: {
    scroll_y_after_outline_to_media: withOutlineScroll,
    scroll_y_after_programmatic_alt_text_without_outline: withoutOutlineProgrammaticScroll,
    build_ms_after_add_component: afterAdd.last_build_ms,
    build_ms_after_remove_component: afterRemove.last_build_ms,
    outline_links_after_add: afterAdd.outline_links,
    outline_links_after_remove: afterRemove.outline_links,
  },
  axe: {
    tags: AXE_TAGS,
    violations: axe,
    critical_or_serious: axe.filter((violation) => ['critical', 'serious'].includes(violation.impact)),
  },
  narrow_viewport: narrow,
  console_errors: consoleErrors,
};

fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(measurements, null, 2) + '\n');
console.log(JSON.stringify({
  assets: measurements.assets.total_bytes,
  dom_nodes: initial.dom_nodes,
  init_ms: initial.metrics.init_ms,
  build_ms: initial.metrics.last_build_ms,
  axe: axe.length,
  console_errors: consoleErrors.length,
  screenshots: fs.readdirSync(OUT).filter((name) => name.endsWith('.png')).sort(),
}, null, 2));

await browser.close();
server.kill('SIGTERM');
