import { createElement } from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { getMyReport } from '@/server/loaders/report';
import { ReportPdf } from '@/server/pdf/report-pdf';

// GET /api/reports/[sessionId]/pdf (architecture: Route handlers): the caller's own report as a PDF, only
// when entitled. Rendered on request and streamed; never stored.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await ctx.params;
  if (!z.uuid().safeParse(sessionId).success) return new Response(null, { status: 404 });
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });
  const r = await getMyReport(sessionId);
  if (!r || r.state !== 'ready') return new Response(null, { status: r?.state === 'locked' ? 402 : 404 });
  const pdf = await renderToBuffer(createElement(ReportPdf, { report: r.report }) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="erosiq-report.pdf"`,
      'cache-control': 'private, no-store',
    },
  });
}
