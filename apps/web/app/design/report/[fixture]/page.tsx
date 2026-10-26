import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import { ReportView } from '@/components/report/report-view';
import { FIXTURE_SPECS, fixture } from '@/server/loaders/couple-fixtures';

// Dev-only preview of the couple report on the ten fixtures (no sign-in, no database). Used for screenshots and
// accessibility checks. Hidden in production unless ENABLE_DESIGN_PAGE=true, like /design.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Report fixture', robots: { index: false, follow: false } };

const labelsOf = (item: string) => Object.fromEntries((ITEMS_BY_ID.get(item as never)?.rows ?? []).map((r) => [r.key, r.label]));

export default async function FixturePage({ params, searchParams }: { params: Promise<{ fixture: string }>; searchParams: Promise<{ as?: string }> }) {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DESIGN_PAGE !== 'true') notFound();
  const { fixture: id } = await params;
  const { as } = await searchParams;
  const fx = fixture(Number(id));
  if (!fx) notFound();
  const me = as === 'B' ? 'B' : 'A';
  return (
    <main id="main" className="mx-auto w-full max-w-app px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      <p className="mb-4 text-small text-muted">
        Fixture {fx.spec.id}: {fx.spec.title} · reading as {fx.couple.names[me]} · {FIXTURE_SPECS.length} fixtures
      </p>
      <ReportView
        sessionId={`00000000-0000-4000-8000-${String(fx.spec.id).padStart(12, '0')}`}
        couple={fx.couple}
        priv={me === 'A' ? fx.privateA : fx.privateB}
        me={me}
        rowLabels={{ pn: labelsOf('14.1'), boundary: labelsOf('12.7') }}
        date="26 October 2026"
      />
    </main>
  );
}
