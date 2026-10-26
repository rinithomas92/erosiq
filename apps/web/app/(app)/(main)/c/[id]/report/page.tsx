import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { ReportV5 } from '@/components/results/report-v5';
import { getMyReportV5 } from '@/server/loaders/report';

export const metadata: Metadata = { title: 'Your detailed report' };
export const dynamic = 'force-dynamic';

// Step 3 · Detailed report /c/:id/report (ErosIQ_Detailed_Report_Template_v1). Written for its owner only,
// from their server-filtered payload. Follows the site theme (D-092).
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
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
