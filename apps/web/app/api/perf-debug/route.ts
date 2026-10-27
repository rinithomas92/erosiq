import { perfEnabled, takeLog } from '@/server/db/perf';

// GET /api/perf-debug[?clear=1]: the query log kept by PERF_DEBUG=1 (see server/db/perf.ts). Local measurement only:
// it answers 404 unless PERF_DEBUG=1, and never on a Vercel production deployment.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!perfEnabled()) return new Response(null, { status: 404 });
  const clear = new URL(req.url).searchParams.get('clear') === '1';
  return Response.json({ queries: takeLog(clear) });
}
