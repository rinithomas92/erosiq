import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SHIELD_NAME, SHIELD_STATUS as S, SHIELD_WHO_SEES } from '@erosiq/content';
import { Umbrella, WineGlasses } from '@/components/art/line-art';
import { AppealForm } from '@/components/shield/appeal-form';
import { BadgeRow } from '@/components/shield/badges';
import { ShieldCard, ShieldProgress } from '@/components/shield/ui';
import { ThemedShield } from '@/components/theme/shield-slots';
import { Button } from '@/components/ui/button';
import { ownBadges, statusPage } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Your ErosShield status' };
export const dynamic = 'force-dynamic';

// Passed, Needs Review (more verification or an appeal), Restricted, or part-way: one status screen, one next action.
export default async function StatusPage() {
  const { user, own, appealOpen } = await statusPage();
  if (!own) redirect('/shield/verify');
  const badges = await ownBadges(user.id);

  if (own.level === 'PASSED') {
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-6">
        <ShieldProgress current={4} />
        <ShieldCard className="items-center text-center">
          <div className="sh-success rounded-full">
            <ThemedShield unlocked label="Your ErosShield is complete" className="w-44" />
          </div>
          <h1 className="font-display text-h1 font-normal">{S.passedTitle}</h1>
          <p className="text-lead text-muted">{S.passedLead}</p>
          <Button asChild>
            <Link href="/assessment">{S.passedCta}</Link>
          </Button>
          <WineGlasses title="Two glasses, clinking" size={180} draw className="text-fg" />
        </ShieldCard>
        <ShieldCard>
          <BadgeRow badges={badges} label="Your badges" fresh />
          {!badges.identityVerified && (
            <div className="flex flex-col gap-3 border-t border-line pt-4">
              <p>{S.idOffer}</p>
              <div>
                <Button asChild variant="secondary" size="sm">
                  <Link href="/shield/verify/id">{S.idOfferCta}</Link>
                </Button>
              </div>
            </div>
          )}
          <p className="text-small text-muted">{SHIELD_WHO_SEES}</p>
        </ShieldCard>
      </div>
    );
  }

  if (own.level === 'RESTRICTED') {
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-6">
        <ShieldCard>
          <h1 className="font-display text-h1 font-normal">{S.restrictedTitle}</h1>
          <p className="text-lead text-muted">{S.restrictedLead}</p>
          <Link href="/privacy#contact" className="self-start font-semibold underline">
            Contact us
          </Link>
        </ShieldCard>
      </div>
    );
  }

  if (own.level === 'NEEDS_REVIEW') {
    const idPath = own.idRequired || own.idOutcome !== null;
    return (
      <div className="mx-auto flex max-w-[720px] flex-col gap-6">
        <ShieldProgress current={2} />
        {/* Needs Review card: a plain surface with a thick border and text, readable on every theme. Not an accusation. */}
        <ShieldCard className="border-2 border-fg">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-3">
              <p className="ui-label">{SHIELD_NAME}</p>
              <h1 className="font-display text-h1 font-normal">{S.reviewTitle}</h1>
              <p className="text-lead text-muted">{S.reviewLead}</p>
            </div>
            <ThemedShield className="hidden w-24 shrink-0 sm:block" />
          </div>
          <div className="flex flex-col gap-3 rounded-panel border border-line bg-tint p-4">
            <h2 className="font-display text-title font-medium">What you can do</h2>
            <div>
              <Button asChild variant={idPath ? 'primary' : 'secondary'}>
                <Link href="/shield/verify/id">{S.reviewNextId}</Link>
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-title font-medium">{S.reviewNextAppeal}</h2>
            <AppealForm sent={appealOpen} />
          </div>
          <Umbrella title="An umbrella" size={150} className="self-end text-fg" />
        </ShieldCard>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-6">
      <ShieldCard>
        <h1 className="font-display text-h1 font-normal">{S.inProgressTitle}</h1>
        <p className="text-lead text-muted">{S.inProgressLead}</p>
        <div>
          <Button asChild>
            <Link href="/shield/verify">{S.inProgressCta}</Link>
          </Button>
        </div>
      </ShieldCard>
    </div>
  );
}
