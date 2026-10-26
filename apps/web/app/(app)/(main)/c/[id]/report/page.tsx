import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import { t } from '@erosiq/content';
import { ReportV5 } from '@/components/results/report-v5';
import { ReportView } from '@/components/report/report-view';
import { coupleReportV2 } from '@/server/flags';
import { coupleReportAccess, loadCoupleReport, loadPrivateReport } from '@/server/loaders/couple-report';
import { getMyReportV5 } from '@/server/loaders/report';

export const metadata: Metadata = { title: 'Your report' };
export const dynamic = 'force-dynamic';

const labelsOf = (item: string) => Object.fromEntries((ITEMS_BY_ID.get(item as never)?.rows ?? []).map((r) => [r.key, r.label]));

// /c/:id/report. With COUPLE_REPORT_V2: one couple report both people read, plus a private tab for the reader.
// Anyone who is not a participant, or whose private row is not theirs, gets a 404 (never a 403).
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  if (coupleReportV2()) {
    const access = await coupleReportAccess(id);
    if (access === 'none') notFound();
    if (access === 'locked') redirect(`/c/${id}/unlock`);
    const [couple, priv] = await Promise.all([loadCoupleReport(id), loadPrivateReport(id)]);
    if (!couple || !priv) {
      return (
        <div className="flex max-w-[640px] flex-col gap-3" aria-live="polite">
          <h1 className="font-display text-h1 font-normal">{t('BUILDING.TITLE')}</h1>
          <p className="text-muted">{t('BUILDING.WAIT')}</p>
        </div>
      );
    }
    const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(couple.generatedAt);
    return <ReportView sessionId={id} couple={couple.payload} priv={priv.payload} me={priv.payload.viewer} rowLabels={{ pn: labelsOf('14.1'), boundary: labelsOf('12.7') }} date={date} />;
  }

  const r = await getMyReportV5(id);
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
  return <ReportV5 r={r.report} />;
}
