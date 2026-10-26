// Puts page images side by side so a whole PDF can be read in a few looks.
// Usage: node tools/qa/sheets.mjs <dir with <prefix>-pNN.png> <prefix> [perSheet=2]
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const [dir, prefix, per = '2'] = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.startsWith(`${prefix}-p`) && f.endsWith('.png')).sort();
const n = Number(per);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 760 * n, height: 1100 } });
let sheet = 0;
for (let i = 0; i < files.length; i += n) {
  const group = files.slice(i, i + n);
  const html = `<body style="margin:0;background:#777;display:flex;gap:6px">${group.map((f) => `<img src="data:image/png;base64,${readFileSync(path.resolve(dir, f)).toString('base64')}" style="width:754px;display:block">`).join('')}</body>`;
  await page.setContent(html);
  await page.waitForLoadState('load');
  await page.screenshot({ path: path.join(dir, `${prefix}-sheet${String(++sheet).padStart(2, '0')}.png`), fullPage: true });
}
await browser.close();
console.log(`${sheet} sheets`);
