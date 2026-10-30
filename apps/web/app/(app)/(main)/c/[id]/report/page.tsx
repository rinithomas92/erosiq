import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import { t } from '@erosiq/content';
import { MomentPage, ThemeMoment } from '@/components/theme/theme-slots';
import { Toast } from '@/components/ui/toast';
import { RefreshSoon } from '@/components/connection/refresh-soon';
import { ReportView } from '@/components/report/report-view';
import { coupleReportAccess, loadCoupleReport, loadPrivateReport } from '@/server/loaders/couple-report';
import { getConnection } from '@/server/loaders/connections';
import { billFor } from '@/server/loaders/payments';

export const metadata: Metadata = { title: 'Your report' };
export const dynamic = 'force-dynamic';

const labelsOf = (item: string) => Object.fromEntries((ITEMS_BY_ID.get(item as never)?.rows ?? []).map((r) => [r.key, r.label]));

// /c/:id/report: one couple report both people read, plus a private tab for the reader. Anyone who is not a
// participant, or whose private row is not theirs, gets a 404 (never a 403). An unpaid session goes to the bill.
export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [access, c] = await Promise.all([coupleReportAccess(id), getConnection(id)]);
  if (access === 'none' || !c) notFound();
  if (access === 'locked') redirect(`/c/${id}/unlock`);
  const [couple, priv] = await Promise.all([loadCoupleReport(id), loadPrivateReport(id)]);
  if (!couple || !priv) {
    const bill = await billFor(id);
    const who = c.name ?? 'Your partner';
    return (
      <div className="flex max-w-[640px] flex-col items-start gap-4" aria-live="polite">
        <MomentPage />
        <ThemeMoment name="calculating" />
        <h1 className="font-display text-h1 font-normal">{t('BUILDING.TITLE')}</h1>
        <p className="text-muted">
          {bill?.coveredBy === 'partner' ? t('BUILDING.GIFT', { x: who }) : t('BUILDING.BOTH')} {t('BUILDING.WAIT')}
        </p>
        <RefreshSoon />
      </div>
    );
  }
  const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(couple.generatedAt);
  return (
    <>
      {q.paid === '1' && <Toast>{`Payment done. Your report is open for both of you.`}</Toast>}
      <ReportView sessionId={id} couple={couple.payload} priv={priv.payload} me={priv.payload.viewer} rowLabels={{ pn: labelsOf('14.1'), boundary: labelsOf('12.7') }} date={date} />
    </>
  );
}
