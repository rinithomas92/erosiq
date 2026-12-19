import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SHIELD_NAME } from '@erosiq/content';
import { Journal } from '@/components/art/line-art';
import { IdStep } from '@/components/shield/id-step';
import { verifyPage } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Verify with an ID' };
export const dynamic = 'force-dynamic';

// ErosShield Layer 3: optional (for the Identity Verified badge) or asked for when a rule or a reviewer needs a closer look.
export default async function IdPage() {
  const { own, devTools } = await verifyPage();
  if (!own || !own.phoneVerified || !own.emailVerified) redirect('/shield/verify/contact');
  if (own.level === 'RESTRICTED' || own.idOutcome === 'VERIFIED') redirect('/shield/status');
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="ui-label">{SHIELD_NAME} · identity</p>
        <h1 className="font-display text-h1 font-normal">{own.idRequired ? 'One more check' : 'Earn the Identity Verified badge'}</h1>
      </div>
      <IdStep consented={own.idConsent} required={own.idRequired} devTools={devTools} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/shield/status" className="rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
          Back to my status
        </Link>
        <Journal title="A journal" size={120} className="text-fg" />
      </div>
    </div>
  );
}
