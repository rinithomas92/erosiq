import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { coupleReportAccess, loadCoupleReport } from '@/server/loaders/couple-report';
import { attachment, coupleReportPdf } from '@/server/pdf/render';

// GET /api/reports/[sessionId]/pdf (architecture: Route handlers): the couple report (the Together part), for
// either participant once the bill is paid. Rendered on request and streamed; never stored. Anyone who is not
// a participant gets a 404 (never a 403); an unpaid participant gets a 402; signed out gets a 401.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await ctx.params;
  if (!z.uuid().safeParse(sessionId).success) return new Response(null, { status: 404 });
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });
  const access = await coupleReportAccess(sessionId);
  if (access === 'none') return new Response(null, { status: 404 });
  if (access === 'locked') return new Response(null, { status: 402 });
  const couple = await loadCoupleReport(sessionId);
  if (!couple) return new Response(null, { status: 404 });
  const { bytes, name } = await coupleReportPdf(couple.payload, sessionId, couple.generatedAt);
  return new Response(bytes as BodyInit, { headers: { 'content-type': 'application/pdf', 'content-disposition': attachment(name), 'cache-control': 'private, no-store' } });
}
