import { createElement } from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { coupleReportV2 } from '@/server/flags';
import { coupleReportAccess, loadCoupleReport } from '@/server/loaders/couple-report';
import { getMyReport } from '@/server/loaders/report';
import { attachment, coupleReportPdf } from '@/server/pdf/render';
import { ReportPdf } from '@/server/pdf/report-pdf';

// GET /api/reports/[sessionId]/pdf (architecture: Route handlers). With COUPLE_REPORT_V2 this is the couple
// report (the Together part), for either participant once the bill is paid. Rendered on request and streamed;
// never stored. Anyone who is not a participant gets a 404; an unpaid participant gets a 402.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await ctx.params;
  if (!z.uuid().safeParse(sessionId).success) return new Response(null, { status: 404 });
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });

  if (coupleReportV2()) {
    const access = await coupleReportAccess(sessionId);
    if (access === 'none') return new Response(null, { status: 404 });
    if (access === 'locked') return new Response(null, { status: 402 });
    const couple = await loadCoupleReport(sessionId);
    if (!couple) return new Response(null, { status: 404 });
    const { bytes, name } = await coupleReportPdf(couple.payload, sessionId, couple.generatedAt);
    return new Response(bytes as BodyInit, { headers: { 'content-type': 'application/pdf', 'content-disposition': attachment(name), 'cache-control': 'private, no-store' } });
  }

  const r = await getMyReport(sessionId);
  if (!r || r.state !== 'ready') return new Response(null, { status: r?.state === 'locked' ? 402 : 404 });
  const pdf = await renderToBuffer(createElement(ReportPdf, { report: r.report }) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), {
    headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="erosiq-report.pdf"`, 'cache-control': 'private, no-store' },
  });
}
