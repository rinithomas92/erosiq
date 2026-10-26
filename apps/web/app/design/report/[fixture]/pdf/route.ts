import { notFound } from 'next/navigation';
import { attachment, coupleReportPdf, privateReportPdf } from '@/server/pdf/render';
import { fixture } from '@/server/loaders/couple-fixtures';

// Dev-only: the couple report PDFs for a fixture, made by the same code the real routes use, so fonts and
// bundling can be checked under the Next runtime. /design/report/1/pdf and /design/report/1/pdf?as=A (private).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ fixture: string }> }) {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DESIGN_PAGE !== 'true') notFound();
  const { fixture: id } = await ctx.params;
  const fx = fixture(Number(id));
  if (!fx) return new Response(null, { status: 404 });
  const as = new URL(req.url).searchParams.get('as');
  const sessionId = `00000000-0000-4000-8000-${String(fx.spec.id).padStart(12, '0')}`;
  const out = as === 'A' || as === 'B' ? await privateReportPdf(as === 'A' ? fx.privateA : fx.privateB, fx.couple, sessionId) : await coupleReportPdf(fx.couple, sessionId, new Date());
  return new Response(out.bytes as BodyInit, { headers: { 'content-type': 'application/pdf', 'content-disposition': attachment(out.name), 'cache-control': 'no-store' } });
}
