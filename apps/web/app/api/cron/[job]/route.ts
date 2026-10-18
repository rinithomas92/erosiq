import { timingSafeEqual } from 'node:crypto';
import { JOBS, type JobName } from '@/server/domain/ops';

// GET /api/cron/[job] (architecture: Route handlers, "Scheduled jobs (Vercel Cron)"): protected by
// CRON_SECRET, which Vercel Cron sends as a bearer token. Responses carry counts only.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function authorised(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request, ctx: { params: Promise<{ job: string }> }) {
  if (!authorised(req.headers.get('authorization'))) return new Response(null, { status: 401 });
  const { job } = await ctx.params;
  if (!(job in JOBS)) return new Response(null, { status: 404 });
  const result = await JOBS[job as JobName]();
  return Response.json({ job, result });
}
