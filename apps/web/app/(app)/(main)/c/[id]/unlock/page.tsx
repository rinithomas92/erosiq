import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { REPORT_PRICE_PAISE } from '@erosiq/content';
import { UnlockPanel } from '@/components/connection/unlock-panel';
import { getConnection } from '@/server/loaders/connections';
import { unlockPage } from '@/server/loaders/payments';

export const metadata: Metadata = { title: 'Unlock your detailed reports' };
export const dynamic = 'force-dynamic';

const price = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(REPORT_PRICE_PAISE / 100);

// 22 · Unlock reports and 23 · Payment result  /c/:id/unlock (wireframes 22–23).
export default async function UnlockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await getConnection(id);
  if (!c || !c.map) notFound();
  const { unlocked, mode } = await unlockPage(id);
  const name = c.name ?? 'your partner';
  return (
    <div className="flex flex-col gap-7">
      <Link href={`/c/${id}`} className="self-start font-semibold underline">
        ← Back to your results
      </Link>
      {!unlocked && (
        <div className="flex flex-col gap-2">
          <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">You &amp; {name}</p>
          <h1 className="font-display text-h1 font-normal">Unlock your detailed reports</h1>
        </div>
      )}
      <UnlockPanel sessionId={id} partnerName={name} price={price} mode={mode} initiallyUnlocked={unlocked} />
    </div>
  );
}
