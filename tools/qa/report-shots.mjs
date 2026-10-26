// Screenshots of the couple report fixtures (and, later, the payment screens) with a headless browser.
// Usage: node tools/qa/report-shots.mjs [baseUrl] [fixtureIds comma list]
// Writes docs/qa/screenshots/couple-report/<fixture>-<viewport>-<theme>-<tab>.png (full page).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base = process.argv[2] ?? 'http://localhost:3200';
const ids = (process.argv[3] ?? '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
const out = path.join(root, 'docs/qa/screenshots/couple-report');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
for (const [vp, size] of [['375', { width: 375, height: 800 }], ['1280', { width: 1280, height: 900 }]]) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: size, colorScheme: theme, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const id of ids) {
      for (const tab of ['together', 'private']) {
        await page.goto(`${base}/design/report/${id}${tab === 'private' ? '#private' : ''}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1200); // let the page hydrate before touching the DOM
        if (tab === 'private') {
          await page.getByRole('tab', { name: 'Just for you' }).click();
          await page.locator('details').evaluateAll((els) => els.forEach((e) => (e.open = true)));
        } else {
          await page.locator('details').evaluateAll((els) => els.forEach((e) => (e.open = true)));
        }
        await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(out, `f${String(id).padStart(2, '0')}-${vp}-${theme}-${tab}.png`), fullPage: true });
      }
    }
    if (errors.length) console.log(`console errors (${vp} ${theme}):`, [...new Set(errors)].slice(0, 5));
    await ctx.close();
  }
}
await browser.close();
console.log('screenshots in', out);
