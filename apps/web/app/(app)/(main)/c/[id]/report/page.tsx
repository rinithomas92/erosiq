import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Download, Shield, TriangleAlert } from 'lucide-react';
import { z } from 'zod';
import { MAP_COPY } from '@erosiq/content';
import { BandMeter, bandText } from '@/components/connection/band-meter';
import { Button } from '@/components/ui/button';
import { getMyReport } from '@/server/loaders/report';

export const metadata: Metadata = { title: 'Your report' };
export const dynamic = 'force-dynamic';

// 24 · Personalised report  /c/:id/report (wireframe 24): contents rail, reading layout (70ch, 18px/1.6),
// PDF download. Reports are always light (Branding: theme rules). Written for its owner only.
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const r = await getMyReport(id);
  if (!r) notFound();
  if (r.state === 'locked') redirect(`/c/${id}/unlock`);
  if (r.state === 'generating') {
    return (
      <div className="flex max-w-[640px] flex-col gap-3" aria-live="polite">
        <h1 className="font-display text-h1 font-normal">Your report is being prepared</h1>
        <p className="text-muted">This usually takes under a minute. Reload this page shortly; you won’t be charged again.</p>
      </div>
    );
  }
  const rep = r.report;
  return (
    <div className="theme-light -mx-4 rounded-card bg-page px-4 py-8 text-fg sm:-mx-8 sm:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/c/${id}`} className="font-semibold underline">
          ← Back to map
        </Link>
        <Button asChild variant="secondary" size="sm">
          <a href={`/api/reports/${id}/pdf`} download>
            <Download aria-hidden />
            Download PDF
          </a>
        </Button>
      </div>
      <div className="flex flex-wrap items-start gap-14">
        <nav aria-label="Report contents" className="sticky top-24 hidden max-w-[260px] flex-[1_1_220px] flex-col gap-0.5 lg:flex">
          <p className="px-3 pb-2 text-small font-bold tracking-[0.08em] text-muted uppercase">Contents</p>
          {rep.sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="rounded-control px-3 py-2 text-label text-muted hover:bg-tint hover:text-fg">
              {s.title}
            </a>
          ))}
        </nav>
        <article className="min-w-0 max-w-[70ch] flex-[999_1_560px] text-report">
          <header className="flex flex-col gap-3 pb-7">
            <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">
              {rep.firstName}’s report · You &amp; {rep.partnerName}
            </p>
            <h1 className="font-display text-display font-normal">Your perspective on this connection</h1>
            <p className="flex gap-2 text-label text-muted">
              <Shield aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.9} />
              Written for you. {rep.partnerName} has their own report. Neither shows the other’s answers.
            </p>
          </header>
          {rep.sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="flex scroll-mt-24 flex-col gap-3 border-t border-line py-8">
              <h2 id={`${s.id}-h`} className="font-display text-h2 font-normal">
                {s.title}
              </h2>
              {s.id === 'summary' && (
                <div className="flex flex-col gap-2">
                  <b className="text-xl">{rep.map.pairLabel}</b>
                  <BandMeter value={rep.map.pair ? { lower: rep.map.pair.lower, upper: rep.map.pair.upper } : null} className="max-w-[360px]" />
                </div>
              )}
              {s.blocks.map((b, i) =>
                s.id === 'boundaries' && b.id.startsWith('BND-') && b.id !== 'BND-INTRO' && b.id !== 'BND-NONE' ? (
                  <div key={`${b.id}-${i}`} className="flex gap-3 rounded-panel border-2 border-fg bg-tint p-5">
                    <TriangleAlert aria-hidden className="mt-1 size-6 shrink-0" strokeWidth={1.8} />
                    <p>{b.text}</p>
                  </div>
                ) : (
                  <div key={`${b.id}-${i}`} className="flex flex-col gap-1">
                    {b.dimension && (
                      <h3 className="mt-2 font-display text-title font-medium">
                        {b.dimension.name} <span className="text-label font-normal text-muted">· {b.dimension.band}</span>
                      </h3>
                    )}
                    {b.title && s.blocks.length > 1 && b.title !== s.title && <h3 className="font-display text-title font-medium">{b.title}</h3>}
                    <p className={b.id === 'DIM-LOW-CONFIDENCE' ? 'text-label text-muted' : undefined}>{b.text}</p>
                  </div>
                ),
              )}
            </section>
          ))}
          <footer className="border-t border-line pt-6 text-small text-muted">
            {MAP_COPY.nonPredictor} Report copy {rep.copyVersion} · {bandText(rep.map.pair ? { lower: rep.map.pair.lower, upper: rep.map.pair.upper } : null)} · map from your versions{' '}
            {rep.map.myVersion} and {rep.map.theirVersion}.
          </footer>
        </article>
      </div>
    </div>
  );
}
