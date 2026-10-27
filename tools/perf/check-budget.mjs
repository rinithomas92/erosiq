// CI guard: first-load JavaScript (gzipped) per public route, read from the HTML of a running production server.
// Fails when a route grows past its budget. The target is 170 KB (docs/perf/report.md). This counts every script tag in the HTML (a little more than Lighthouse's load-time number); the limits below are a
// ratchet just above today's size, to be lowered whenever a change makes a route smaller.
// Usage: node tools/perf/check-budget.mjs --base http://localhost:3100
import { gzipSync } from 'node:zlib';

const base = process.argv[process.argv.indexOf('--base') + 1] || 'http://localhost:3100';
const LIMIT_KB = { '/': 240, '/about': 240, '/sign-in': 255, '/sign-up': 255 };
let failed = false;
for (const [route, limit] of Object.entries(LIMIT_KB)) {
  const html = await (await fetch(base + route)).text();
  const srcs = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+\.js[^"]*)"/g)].map((m) => m[1]))];
  let bytes = 0;
  for (const s of srcs) bytes += gzipSync(Buffer.from(await (await fetch(new URL(s, base))).arrayBuffer())).length;
  const kb = Math.round(bytes / 1024);
  const ok = kb <= limit;
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${route.padEnd(10)} ${String(kb).padStart(4)} KB gz of JS (limit ${limit} KB, target 170 KB)`);
}
process.exit(failed ? 1 : 0);
