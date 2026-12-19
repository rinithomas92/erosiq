import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SHIELD_NAME, SHIELD_STEPS as T } from '@erosiq/content';
import { Polaroids } from '@/components/art/line-art';
import { SelfieStep } from '@/components/shield/selfie-step';
import { ShieldProgress } from '@/components/shield/ui';
import { verifyPage } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Live selfie check' };
export const dynamic = 'force-dynamic';

// ErosShield step 2: the live selfie (Layer 2). The camera is allowed on this route only (proxy.ts).
export default async function SelfiePage() {
  const { own, devTools } = await verifyPage();
  if (!own || !own.phoneVerified || !own.emailVerified) redirect('/shield/verify/contact');
  if (own.livenessPassed || own.level === 'PASSED' || own.level === 'NEEDS_REVIEW' || own.level === 'RESTRICTED') redirect('/shield/verify');
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="ui-label">{SHIELD_NAME} · step 2 of 3</p>
        <h1 className="font-display text-h1 font-normal">{T.selfieTitle}</h1>
      </div>
      <ShieldProgress current={1} />
      <SelfieStep consented={own.selfieConsent} devTools={devTools} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/shield" className="rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
          How {SHIELD_NAME} works
        </Link>
        <Polaroids title="Instant photographs" size={120} className="text-fg" />
      </div>
    </div>
  );
}
