/**
 * Playwright config for the static experiments in reports/experiments/.
 *
 * These tests need no Drupal site, database or network. They run against a
 * local static server so the published pages can be checked before a push.
 */
import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Playwright normally downloads the exact browser revision it was built for.
 * On a developer machine that already has a newer locally recorded headless
 * shell, use it instead of failing on a missing revision. CI always installs
 * the matching browser, so this fallback is skipped there.
 */
function localHeadlessShell(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  }
  if (process.env.CI) {
    return undefined;
  }
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH
    ?? (process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
      : process.platform === 'win32'
        ? path.join(process.env.LOCALAPPDATA ?? os.homedir(), 'ms-playwright')
        : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!fs.existsSync(base)) {
    return undefined;
  }
  const revisions = fs.readdirSync(base)
    .filter((name) => name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()));
  for (const revision of revisions) {
    const directory = path.join(base, revision);
    for (const entry of fs.readdirSync(directory)) {
      const candidate = path.join(directory, entry, 'chrome-headless-shell');
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

const executablePath = localHeadlessShell();

export default defineConfig({
  testDir: './experiments',
  outputDir: './reports/experiments-test-results',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 5000 },
  reporter: [
    ['list'],
    ['json', { outputFile: './reports/experiments-results.json' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    ignoreHTTPSErrors: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: `node ${path.join(__dirname, 'scripts', 'serve-reports.mjs')}`,
    port: 4173,
    reuseExistingServer: true,
    timeout: 30000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
