// Screenshots of every payment screen (the /design/pay/* previews) at 375 and 1280, light and dark.
// Usage: node tools/qa/pay-shots.mjs [baseUrl]   Writes docs/qa/screenshots/payments/<state>-<viewport>-<theme>.png
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.argv[2] ?? 'http://localhost:3200';
const out = path.join(root, 'docs/qa/screenshots/payments');
mkdirSync(out, { recursive: true });
const STATES = ['choose', 'waiting', 'waiting-cooldown', 'half-needed', 'confirming', 'failed', 'building', 'gift', 'ready', 'card-choose', 'card-waiting', 'card-half-needed', 'card-paid'];
const browser = await chromium.launch();
for (const [vp, size] of [['375', { width: 375, height: 800 }], ['1280', { width: 1280, height: 800 }]]) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: size, colorScheme: theme });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const s of STATES) {
      await page.goto(`${base}/design/pay/${s}`, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(out, `${s}-${vp}-${theme}.png`), fullPage: true });
    }
    if (errors.length) console.log(`console errors (${vp} ${theme}):`, [...new Set(errors)].slice(0, 3));
    await ctx.close();
  }
}
await browser.close();
console.log('screenshots in', out);
