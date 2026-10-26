import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { coupleReportV2 } from '@/server/flags';
import { coupleReportAccess, loadCoupleReport, loadPrivateReport } from '@/server/loaders/couple-report';
import { attachment, privateReportPdf } from '@/server/pdf/render';

// GET /api/reports/[sessionId]/pdf/private: the reader's own Just for you pages as a PDF. Owner only: anyone
// else (the partner, a stranger) gets a 404, never a 403. Rendered on request; never stored.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await ctx.params;
  if (!coupleReportV2() || !z.uuid().safeParse(sessionId).success) return new Response(null, { status: 404 });
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });
  const access = await coupleReportAccess(sessionId);
  if (access === 'none') return new Response(null, { status: 404 });
  if (access === 'locked') return new Response(null, { status: 402 });
  const [priv, couple] = await Promise.all([loadPrivateReport(sessionId), loadCoupleReport(sessionId)]);
  if (!priv || !couple) return new Response(null, { status: 404 });
  const { bytes, name } = await privateReportPdf(priv.payload, couple.payload, sessionId);
  return new Response(bytes as BodyInit, { headers: { 'content-type': 'application/pdf', 'content-disposition': attachment(name), 'cache-control': 'private, no-store' } });
}
