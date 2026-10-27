// Server-side timing per route: time to the first byte, total time, and every database query the request made
// (count, total time, transactions), read from /api/perf-debug (the server must run with PERF_DEBUG=1).
// Signed in as the demo person Alex, who has a finished assessment and a connection with Jamie; the connection
// is paid for once (practice checkout) so the unlock, report and PDF pages are measured in their real state.
//
// Usage: node tools/perf/measure.mjs --base http://localhost:3100 --runs 7 --out docs/perf/data/baseline-server.json
// Needs: pnpm db:demo already run, the app running (next start) with PERF_DEBUG=1 and PAYMENTS_MODE=mock.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../apps/web/node_modules/@playwright/test/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = arg('base', 'http://localhost:3100');
const runs = Number(arg('runs', '7'));
const outFile = path.resolve(root, arg('out', 'docs/perf/data/server.json'));
const PASSWORD = 'ErosIQ-demo-2026';

export async function signedInCookies(email = 'alex@demo.erosiq.local') {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${base}/sign-in`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
  await page.goto(`${base}/home`);
  // The connection with Jamie (the one whose map is ready), not Riley's pending request.
  const href = await page.getByRole('link', { name: /Jamie/ }).first().getAttribute('href');
  const conn = /\/c\/([0-9a-f-]{36})/.exec(href ?? '')?.[1];
  const cookies = await ctx.cookies();
  return { browser, ctx, page, conn, cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') };
}

/** Pays the connection in full on the practice checkout, so unlock, report and the PDFs exist. */
export async function ensurePaid(page, conn) {
  await page.goto(`${base}/c/${conn}/report`);
  if (/\/report/.test(page.url()) && (await page.getByRole('tab', { name: 'Together' }).count())) return;
  await page.goto(`${base}/c/${conn}/unlock`);
  await page.getByRole('button', { name: /^I’ll cover it/ }).click();
  await page.waitForURL(/\/checkout\?order=/);
  await page.getByRole('button', { name: 'Pay (test)', exact: true }).click();
  await page.waitForURL(/\/unlock\?confirming/);
  await page.getByRole('link', { name: 'Read our report' }).first().waitFor({ timeout: 120_000 });
}

export function routesFor(conn, invite) {
  const pub = [['/', 'Landing'], ['/about', 'About'], ['/sign-in', 'Sign in'], ['/sign-up', 'Sign up']];
  const authed = [
    ['/home', 'Home / connections'],
    ['/welcome/profile', 'Profile'],
    ['/assessment', 'Assessment start'],
    ['/assessment/intellectual', 'Assessment part'],
    ['/assessment/intellectual/1', 'Assessment question'],
    ['/assessment/needs', 'Needs and boundaries'],
    ['/assessment/priorities', 'Priorities'],
    ['/assessment/me', 'My assessment'],
    [`/c/${conn}`, 'Connection / Compatibility Map'],
    [`/c/${conn}/unlock`, 'Unlock (the bill)'],
    [`/c/${conn}/report`, 'Report'],
    [`/api/reports/${conn}/pdf`, 'PDF: couple report'],
    [`/api/reports/${conn}/pdf/private`, 'PDF: private pages'],
    ['/settings', 'Settings'],
  ];
  if (invite) pub.push([invite, 'Invite landing']);
  return { pub, authed };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const p90 = (xs) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * 0.9))];

async function one(url, cookie) {
  await fetch(`${base}/api/perf-debug?clear=1`);
  const t0 = performance.now();
  const res = await fetch(url, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
  const ttfb = performance.now() - t0;
  const body = await res.arrayBuffer();
  const total = performance.now() - t0;
  const { queries } = await (await fetch(`${base}/api/perf-debug`)).json();
  const real = queries.filter((q) => !/^(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE)/i.test(q.sql));
  return { status: res.status, ttfb, total, bytes: body.byteLength, queries: real.length, statements: queries.length, dbMs: queries.reduce((s, q) => s + q.ms, 0), sql: real.map((q) => q.sql) };
}

async function main() {
  const probe = await fetch(`${base}/api/perf-debug`);
  if (probe.status === 404) throw new Error('start the app with PERF_DEBUG=1 (see apps/web/server/db/perf.ts)');
  const s = await signedInCookies();
  if (!s.conn) throw new Error('no connection found for Alex: run pnpm db:demo');
  await ensurePaid(s.page, s.conn);
  const invite = process.env.INVITE_CODE ? `/i/${process.env.INVITE_CODE}` : null;
  const { pub, authed } = routesFor(s.conn, invite);
  const rows = [];
  for (const [route, name, cookie] of [...pub.map((r) => [...r, null]), ...authed.map((r) => [...r, s.cookie])]) {
    await one(`${base}${route}`, cookie); // warm up: first request compiles nothing in a production build but opens connections
    const rs = [];
    for (let i = 0; i < runs; i++) rs.push(await one(`${base}${route}`, cookie));
    const last = rs[rs.length - 1];
    rows.push({
      route: route.replace(s.conn, ':id'),
      name,
      status: last.status,
      ttfbMedian: Math.round(median(rs.map((r) => r.ttfb))),
      ttfbP90: Math.round(p90(rs.map((r) => r.ttfb))),
      totalMedian: Math.round(median(rs.map((r) => r.total))),
      bytes: last.bytes,
      queries: last.queries,
      statements: last.statements,
      dbMs: Math.round(median(rs.map((r) => r.dbMs))),
      sql: last.sql,
    });
    console.log(`${String(last.status).padEnd(4)} ${route.replace(s.conn, ':id').padEnd(44)} ttfb ${String(Math.round(median(rs.map((r) => r.ttfb)))).padStart(4)} ms  queries ${String(last.queries).padStart(2)} (${String(last.statements).padStart(2)} statements, ${String(Math.round(median(rs.map((r) => r.dbMs)))).padStart(3)} ms in db)`);
  }
  await s.browser.close();
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({ base, runs, at: new Date().toISOString(), rows }, null, 2));
  console.log('written', outFile);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
