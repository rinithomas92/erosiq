import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { BillPanel } from '@/components/connection/bill-panel';
import { requireProfile } from '@/server/auth/session';
import { getConnection } from '@/server/loaders/connections';
import { billFor } from '@/server/loaders/payments';

export const metadata: Metadata = { title: 'Unlock your report' };
export const dynamic = 'force-dynamic';

// 22 · Choose how to pay, and 23 · Payment result  /c/:id/unlock: the session bill (Split it / I'll cover it,
// waiting for a partner, confirming, building). The bill is read fresh from the server on every request.
export default async function UnlockPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ confirming?: string; failed?: string; share?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await getConnection(id);
  if (!c || !c.map) notFound();
  const name = c.name ?? 'your partner';
  const [bill, { profile }] = await Promise.all([billFor(id), requireProfile()]);
  if (!bill) notFound();
  if (bill.state === 'PAID' && bill.reportState === 'READY') redirect(`/c/${id}/report${q.confirming === '1' ? '?paid=1' : ''}`);
  return (
    <div className="flex flex-col gap-7">
      <Link href={`/c/${id}`} className="self-start font-semibold underline">
        ← Back to our results
      </Link>
      <BillPanel sessionId={id} meName={profile.firstName} partnerName={name} initial={bill} startConfirming={q.confirming === '1'} startFailed={q.failed === '1'} awaiting={q.share === 'HALF' || q.share === 'REST' ? q.share : 'FULL'} />
    </div>
  );
}
