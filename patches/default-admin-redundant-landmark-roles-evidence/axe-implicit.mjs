// Run axe aria-allowed-role on fixtures with allowImplicit true and false.
// Usage: node axe-implicit.mjs <playwright module dir> <axe.min.js> <fixtures dir>
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const [pwDir, axePath, dir] = process.argv.slice(2);
const require = createRequire(resolve(pwDir, 'package.json'));
const { chromium } = require('playwright');
const axeSource = readFileSync(axePath, 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();
const files = readdirSync(dir).filter((f) => f.endsWith('.html')).sort();
for (const allowImplicit of [true, false]) {
  console.log(`== allowImplicit: ${allowImplicit}`);
  for (const file of files) {
    await page.goto(pathToFileURL(join(dir, file)).href);
    await page.addScriptTag({ content: axeSource });
    const out = await page.evaluate(async (allow) => {
      window.axe.configure({ checks: [{ id: 'aria-allowed-role', options: { allowImplicit: allow } }] });
      const r = await window.axe.run(document, { runOnly: { type: 'rule', values: ['aria-allowed-role'] } });
      return { version: window.axe.version, nodes: r.violations.flatMap((v) => v.nodes.map((n) => n.html.slice(0, 60) + ' => ' + n.any.concat(n.all, n.none).map((c) => c.message).join(' / '))) };
    }, allowImplicit);
    console.log(`${file}  axe ${out.version}  violations=${out.nodes.length}`);
    for (const n of out.nodes) console.log('   ', n);
  }
}
await browser.close();
