import 'server-only';
import { Client } from 'pg';

// Debug-only query timing (docs/perf). Switched on by PERF_DEBUG=1 and never in production: every query on
// every pooled connection is timed and kept in a small in-memory log, which /api/perf-debug returns and clears.
// The log holds the first 90 characters of the SQL text and a duration, never parameters or rows.

export interface QueryEntry {
  sql: string;
  ms: number;
  at: number;
}

const G = globalThis as unknown as { __erosiqPerf?: { log: QueryEntry[]; patched: boolean } };
const state = (G.__erosiqPerf ??= { log: [], patched: false });

export function perfEnabled(): boolean {
  return process.env.PERF_DEBUG === '1' && process.env.VERCEL_ENV !== 'production';
}

export function installQueryTimer(): void {
  if (!perfEnabled() || state.patched) return;
  state.patched = true;
  const proto = Client.prototype as unknown as { query: (...a: unknown[]) => unknown };
  const orig = proto.query;
  proto.query = function (this: unknown, ...args: unknown[]) {
    const t0 = performance.now();
    const first = args[0] as string | { text?: string } | undefined;
    const text = (typeof first === 'string' ? first : first?.text ?? '').replace(/\s+/g, ' ').slice(0, 90);
    const done = () => {
      state.log.push({ sql: text, ms: performance.now() - t0, at: Date.now() });
      if (state.log.length > 5000) state.log.splice(0, 1000);
    };
    const r = orig.apply(this, args) as unknown;
    if (r && typeof (r as Promise<unknown>).then === 'function') (r as Promise<unknown>).then(done, done);
    return r;
  } as typeof proto.query;
}

export function takeLog(clear: boolean): QueryEntry[] {
  const out = [...state.log];
  if (clear) state.log.length = 0;
  return out;
}
