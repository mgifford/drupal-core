/**
 * Accessibility-infrastructure config for task-level fixtures.
 *
 * These tests run against the dependency-free static server in scripts/.
 * They do not need Drupal, Docker or a DDEV site. Drupal-site task bindings are
 * separate and remain opt-in.
 */
import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function localHeadlessShell(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  if (process.env.CI) return undefined;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH
    ?? (process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
      : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!fs.existsSync(base)) return undefined;
  const revisions = fs.readdirSync(base)
    .filter((name) => name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()));
  for (const revision of revisions) {
    for (const entry of fs.readdirSync(path.join(base, revision))) {
      const candidate = path.join(base, revision, entry, 'chrome-headless-shell');
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

const executablePath = localHeadlessShell();

export default defineConfig({
  testDir: './observatory',
  outputDir: './reports/observatory-test-results',
  preserveOutput: 'always',
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  expect: { timeout: 7000 },
  reporter: [['list'], ['json', { outputFile: './reports/observatory-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4175',
    ignoreHTTPSErrors: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: `PORT=4175 node ${path.join(__dirname, 'scripts', 'serve-reports.mjs')}`,
    port: 4175,
    reuseExistingServer: true,
    timeout: 30000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
