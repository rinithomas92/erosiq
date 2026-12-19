import Link from 'next/link';
import { PARTNER_PENDING } from '@erosiq/content';
import { BadgeRow, type BadgeSet } from './badges';
import { ReportDialog } from './report-dialog';
import { VideoIntro } from './video-intro';
import { ShieldCard } from './ui';
import { Button } from '@/components/ui/button';

type Badges = BadgeSet & { passed: boolean };
interface IntroView {
  enabled: boolean;
  latest: { id: string; status: 'REQUESTED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'COMPLETED'; mine: boolean } | null;
  showSafetyReminder: boolean;
}

// What a connection page shows about ErosShield: each person's badge level (never the data behind it), the report / block
// entry point, and the feature-flagged video hello. Server-rendered from yes/no badges only.

export function ConnectionSafety({ sessionId, partnerName, mine, theirs, blocked, intro, canReport }: { sessionId: string; partnerName: string; mine: Badges; theirs: Badges; blocked: boolean; intro: IntroView; canReport: boolean }) {
  return (
    <section aria-labelledby="cs" className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="cs" className="font-display text-title font-medium">
          Verification
        </h2>
        <Link href="/shield" className="text-label font-semibold underline">
          About ErosShield
        </Link>
      </div>
      <BadgeRow badges={theirs} label={`${partnerName}’s badges`} compact disclaimer={false} />
      <BadgeRow badges={mine} label="Your badges" compact />
      {canReport && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <ReportDialog sessionId={sessionId} alreadyBlocked={blocked} />
        </div>
      )}
      {intro.enabled && theirs.passed && mine.passed && <VideoIntro sessionId={sessionId} latest={intro.latest} showSafetyReminder={intro.showSafetyReminder} />}
    </section>
  );
}

/** Shown in place of the assessment steps until both people have passed ErosShield. */
export function WaitingForVerification({ meDone, partnerName }: { meDone: boolean; partnerName: string }) {
  return (
    <ShieldCard>
      <h2 className="font-display text-h2 font-normal">{PARTNER_PENDING.title}</h2>
      <p className="text-muted">{meDone ? PARTNER_PENDING.them.replace('The other person', partnerName) : PARTNER_PENDING.me}</p>
      {!meDone && (
        <div>
          <Button asChild>
            <Link href="/shield/verify">Continue verification</Link>
          </Button>
        </div>
      )}
    </ShieldCard>
  );
}
