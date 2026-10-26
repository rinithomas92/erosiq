// Renders a PDF to one PNG per page so a person can look at it. Free and local: pdf.js (a dev dependency) draws
// each page on a canvas in headless Chromium. Usage: node tools/qa/pdf-to-png.mjs <file.pdf> [outDir] [scale]
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [file, outArg, scaleArg] = process.argv.slice(2);
if (!file) throw new Error('usage: node tools/qa/pdf-to-png.mjs <file.pdf> [outDir] [scale]');
const out = path.resolve(outArg ?? path.join(root, 'test-results/pdf-images'));
const scale = Number(scaleArg ?? 1.25);
mkdirSync(out, { recursive: true });
const pdfjs = path.join(root, 'apps/web/node_modules/pdfjs-dist/build');
const base = path.basename(file, '.pdf');

const server = createServer((req, res) => {
  const send = (buf, type) => {
    res.writeHead(200, { 'content-type': type, 'access-control-allow-origin': '*' });
    res.end(buf);
  };
  if (req.url === '/doc.pdf') return send(readFileSync(path.resolve(file)), 'application/pdf');
  if (req.url === '/pdf.min.mjs') return send(readFileSync(path.join(pdfjs, 'pdf.min.mjs')), 'text/javascript');
  if (req.url === '/pdf.worker.min.mjs') return send(readFileSync(path.join(pdfjs, 'pdf.worker.min.mjs')), 'text/javascript');
  send('<!doctype html><body style="margin:0;background:#888"><div id="pages"></div></body>', 'text/html');
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
await page.goto(`http://localhost:${port}/`);
const n = await page.evaluate(
  async ({ scale }) => {
    const lib = await import('/pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    const doc = await lib.getDocument({ url: '/doc.pdf' }).promise;
    const host = document.getElementById('pages');
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i);
      const vp = pg.getViewport({ scale });
      const c = document.createElement('canvas');
      c.id = `p${i}`;
      c.width = vp.width;
      c.height = vp.height;
      c.style.display = 'block';
      c.style.marginBottom = '8px';
      host.appendChild(c);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    }
    return doc.numPages;
  },
  { scale },
);
for (let i = 1; i <= n; i++) await page.locator(`#p${i}`).screenshot({ path: path.join(out, `${base}-p${String(i).padStart(2, '0')}.png`) });
await browser.close();
server.close();
console.log(`${n} pages -> ${out}`);
