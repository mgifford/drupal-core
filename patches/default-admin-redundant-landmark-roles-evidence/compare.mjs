// Compare Chromium's native accessibility tree for before/after fixtures.
// Usage: node compare.mjs <playwright module dir> <fixtures dir>
// Each fixture pair is <name>.before.html and <name>.after.html.
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const [pwDir, dir] = process.argv.slice(2);
const require = createRequire(resolve(pwDir, 'package.json'));
const { chromium } = require('playwright');

const LANDMARKS = new Set(['banner', 'navigation', 'main', 'complementary', 'contentinfo', 'region', 'form', 'search']);

async function tree(page, file) {
  await page.goto(pathToFileURL(file).href);
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes
    .filter((n) => !n.ignored)
    .map((n) => `${n.role?.value}|${n.name?.value ?? ''}`)
    .filter((s) => !s.startsWith('StaticText|') && !s.startsWith('InlineTextBox|'));
}

const browser = await chromium.launch();
const page = await browser.newPage();
console.log(`Chromium ${browser.version()}`);
let failures = 0;
const names = readdirSync(dir).filter((f) => f.endsWith('.before.html')).map((f) => f.replace('.before.html', ''));
for (const name of names.sort()) {
  const before = await tree(page, join(dir, `${name}.before.html`));
  const after = await tree(page, join(dir, `${name}.after.html`));
  const same = JSON.stringify(before) === JSON.stringify(after);
  if (!same) failures++;
  const marks = after.filter((s) => LANDMARKS.has(s.split('|')[0]));
  console.log(`${same ? 'SAME' : 'DIFF'}  ${name}  nodes=${after.length}  landmarks: ${marks.join(', ') || 'none'}`);
  if (!same) {
    console.log('  before:', before.join(' ; '));
    console.log('  after: ', after.join(' ; '));
  }
}
await browser.close();
process.exit(failures ? 1 : 0);
