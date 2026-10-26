// Per-chapter screenshots for visual review. Usage: node tools/qa/report-chapters.mjs <fixture> <width> <light|dark> [baseUrl]
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [id = '1', width = '375', theme = 'light', base = 'http://localhost:3200'] = process.argv.slice(2);
const out = path.join(root, '.scratch/chapters');
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: Number(width), height: 900 }, colorScheme: theme });
const p = await ctx.newPage();
await p.goto(`${base}/design/report/${id}`, { waitUntil: 'networkidle' });
await p.locator('details').evaluateAll((els) => els.forEach((e) => (e.open = true)));
for (let n = 0; n <= 9; n++) {
  const el = p.locator(`#chapter-${n}`);
  await el.screenshot({ path: path.join(out, `c${n}-${width}-${theme}.png`) });
}
await p.getByRole('tab', { name: 'Just for you' }).click();
await p.locator('details').evaluateAll((els) => els.forEach((e) => (e.open = true)));
await p.locator('#panel-private').screenshot({ path: path.join(out, `private-${width}-${theme}.png`) });
await b.close();
console.log('ok', out);
