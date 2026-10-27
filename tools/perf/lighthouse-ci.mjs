// CI guard: Lighthouse (mobile, simulated slow 4G) on the public pages of a running production server.
// Fails on layout shift, blocking time or a performance score under the floor. Signed-in pages (map, report) are
// measured locally with tools/perf/lighthouse.mjs, because they need seeded accounts and a paid connection.
// Usage: node tools/perf/lighthouse-ci.mjs --base http://localhost:3100
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lighthouse from 'lighthouse';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const base = process.argv[process.argv.indexOf('--base') + 1] || 'http://localhost:3100';
const PORT = 9335;
const LIMITS = { score: 65, cls: 0.05, tbt: 600 };
const ctx = await chromium.launchPersistentContext(mkdtempSync(path.join(os.tmpdir(), 'erosiq-lhci-')), { headless: true, args: [`--remote-debugging-port=${PORT}`] });
let failed = false;
for (const route of ['/', '/sign-in']) {
  const r = await lighthouse(base + route, { port: PORT, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'mobile', throttlingMethod: 'simulate' });
  const a = r.lhr.audits;
  const got = { score: Math.round(r.lhr.categories.performance.score * 100), cls: a['cumulative-layout-shift'].numericValue, tbt: a['total-blocking-time'].numericValue };
  const ok = got.score >= LIMITS.score && got.cls <= LIMITS.cls && got.tbt <= LIMITS.tbt;
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${route.padEnd(9)} score ${got.score} (min ${LIMITS.score})  cls ${got.cls.toFixed(3)} (max ${LIMITS.cls})  tbt ${Math.round(got.tbt)} ms (max ${LIMITS.tbt})  lcp ${Math.round(a['largest-contentful-paint'].numericValue)} ms`);
}
await ctx.close();
process.exit(failed ? 1 : 0);
