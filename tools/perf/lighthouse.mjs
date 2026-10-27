// Lighthouse (mobile profile, simulated slow 4G and 4x CPU slowdown) for each route, signed in as the demo person
// Alex where the page needs it. A persistent Chromium context signs in and is then the browser Lighthouse drives, so
// both share cookies. Writes one JSON row per route; run each route several times and take the median.
//
// Usage: node tools/perf/lighthouse.mjs --base http://localhost:3100 --runs 3 --out docs/perf/data/baseline-lighthouse.json [--only landing,home]   (matches route names; a bare / argument is rewritten by Git Bash)
// Needs: pnpm db:demo already run, the app running (next start) with PAYMENTS_MODE=mock, and the connection paid for
// (tools/perf/measure.mjs does that).
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = arg('base', 'http://localhost:3100');
const runs = Number(arg('runs', '3'));
const outFile = path.resolve(root, arg('out', 'docs/perf/data/lighthouse.json'));
const only = arg('only', '')?.split(',').filter(Boolean);
const PORT = 9333;
const PASSWORD = 'ErosIQ-demo-2026';

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const profile = mkdtempSync(path.join(os.tmpdir(), 'erosiq-lh-'));
const ctx = await chromium.launchPersistentContext(profile, { headless: true, args: [`--remote-debugging-port=${PORT}`] });
const page = await ctx.newPage();
await page.goto(`${base}/sign-in`);
await page.getByLabel('Email').fill('alex@demo.erosiq.local');
await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
await page.goto(`${base}/home`);
const href = await page.getByRole('link', { name: /Jamie/ }).first().getAttribute('href');
const conn = /\/c\/([0-9a-f-]{36})/.exec(href ?? '')?.[1];
if (!conn) throw new Error('no Jamie connection: run pnpm db:demo and tools/perf/measure.mjs first');

const ROUTES = [
  ['/', 'Landing', false],
  ['/about', 'About', false],
  ['/sign-in', 'Sign in', false],
  ['/sign-up', 'Sign up', false],
  ['/home', 'Home / connections', true],
  ['/assessment/me', 'My assessment', true],
  [`/c/${conn}`, 'Connection / Compatibility Map', true],
  [`/c/${conn}/unlock`, 'Unlock (the bill)', true],
  [`/c/${conn}/report`, 'Report', true],
  ['/settings', 'Settings', true],
].filter(([_r, n]) => !only?.length || only.some((o) => n.toLowerCase().includes(o.toLowerCase())));

const flags = { port: PORT, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'mobile', throttlingMethod: 'simulate', disableStorageReset: false };
const rows = [];
for (const [route, name] of ROUTES) {
  const rs = [];
  for (let i = 0; i < runs; i++) {
    const r = await lighthouse(`${base}${route}`, flags);
    const a = r.lhr.audits;
    const res = a['resource-summary']?.details?.items ?? [];
    const get = (t) => res.find((x) => x.resourceType === t)?.transferSize ?? 0;
    rs.push({
      score: Math.round((r.lhr.categories.performance.score ?? 0) * 100),
      ttfb: a['server-response-time']?.numericValue ?? 0,
      fcp: a['first-contentful-paint']?.numericValue ?? 0,
      lcp: a['largest-contentful-paint']?.numericValue ?? 0,
      cls: a['cumulative-layout-shift']?.numericValue ?? 0,
      tbt: a['total-blocking-time']?.numericValue ?? 0,
      si: a['speed-index']?.numericValue ?? 0,
      scriptBytes: get('script'),
      totalBytes: get('total'),
      requests: a['network-requests']?.details?.items?.length ?? 0,
      lcpElement: a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 80) ?? '',
    });
  }
  const m = (k) => median(rs.map((x) => x[k]));
  const row = { route: route.replace(conn, ':id'), name, runs, score: m('score'), ttfb: Math.round(m('ttfb')), fcp: Math.round(m('fcp')), lcp: Math.round(m('lcp')), cls: Number(m('cls').toFixed(3)), tbt: Math.round(m('tbt')), si: Math.round(m('si')), scriptKB: Math.round(m('scriptBytes') / 1024), totalKB: Math.round(m('totalBytes') / 1024), requests: m('requests'), lcpElement: rs[0].lcpElement };
  rows.push(row);
  console.log(`${row.route.padEnd(30)} score ${String(row.score).padStart(3)}  ttfb ${String(row.ttfb).padStart(4)}  fcp ${String(row.fcp).padStart(5)}  lcp ${String(row.lcp).padStart(5)}  cls ${row.cls}  tbt ${String(row.tbt).padStart(4)}  js ${String(row.scriptKB).padStart(4)} KB  total ${String(row.totalKB).padStart(4)} KB  ${row.requests} req`);
}
await ctx.close();
mkdirSync(path.dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify({ base, runs, at: new Date().toISOString(), rows }, null, 2));
console.log('written', outFile);
process.exit(0);
