import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SHIELD_NAME, SHIELD_STEPS as T, SHIELD_WHO_SEES } from '@erosiq/content';
import { Envelope } from '@/components/art/line-art';
import { ContactStep } from '@/components/shield/contact-step';
import { ShieldProgress } from '@/components/shield/ui';
import { ThemedShield } from '@/components/theme/shield-slots';
import { contactPage } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Confirm your phone and email' };
export const dynamic = 'force-dynamic';

// ErosShield step 1: phone + email one-time codes (Layer 1).
export default async function ContactPage() {
  const d = await contactPage();
  if (!d) redirect('/home');
  if (d.own.phoneVerified && d.own.emailVerified) redirect('/shield/verify');
  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-3">
          <p className="ui-label">{SHIELD_NAME} · step 1 of 3</p>
          <h1 className="font-display text-h1 font-normal">{T.contactTitle}</h1>
          <p className="text-lead text-muted">{T.contactLead}</p>
        </div>
        <ThemedShield className="hidden w-24 shrink-0 sm:block" />
      </div>
      <ShieldProgress current={0} />
      <ContactStep phone={d.plan.phone} email={d.plan.email} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-[46ch] text-small text-muted">{SHIELD_WHO_SEES}</p>
        <Envelope title="An envelope" size={120} draw className="text-fg" />
      </div>
      <Link href="/shield" className="self-start rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
        How {SHIELD_NAME} works
      </Link>
    </div>
  );
}
