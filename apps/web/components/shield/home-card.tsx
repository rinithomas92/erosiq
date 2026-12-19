import Link from 'next/link';
import { SHIELD_NAME, SHIELD_STATUS as S } from '@erosiq/content';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Button } from '@/components/ui/button';
import { ThemedShield } from '@/components/theme/shield-slots';
import { BadgeRow, type BadgeSet } from './badges';

// Home: where the person stands in ErosShield, and one next action. Passed shows the badges; everything else points to the step.
export function ShieldHomeCard({ level, badges }: { level: 'NOT_STARTED' | 'IN_PROGRESS' | 'PASSED' | 'NEEDS_REVIEW' | 'RESTRICTED'; badges: BadgeSet }) {
  const passed = level === 'PASSED';
  const copy = passed
    ? { title: S.passedTitle, text: 'Your assessment is unlocked.', cta: 'See my status', href: '/shield/status' }
    : level === 'NEEDS_REVIEW'
      ? { title: S.reviewTitle, text: 'A little more verification, or an appeal to a person.', cta: 'See what to do', href: '/shield/status' }
      : level === 'RESTRICTED'
        ? { title: S.restrictedTitle, text: 'A reviewer has paused your account.', cta: 'See details', href: '/shield/status' }
        : { title: 'Verify to unlock your assessment', text: 'Two codes and a quick camera check. About 3 minutes.', cta: level === 'NOT_STARTED' ? 'Start verification' : S.inProgressCta, href: '/shield/verify' };
  return (
    <section aria-labelledby="shield" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Eyebrow className="mb-0">{SHIELD_NAME}</Eyebrow>
          <h2 id="shield" className="font-display text-title font-medium">
            {copy.title}
          </h2>
        </div>
        <ThemedShield unlocked={passed} className="w-14 shrink-0" />
      </div>
      <p className="text-muted">{copy.text}</p>
      {passed && <BadgeRow badges={badges} label="Your badges" compact />}
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant={passed ? 'secondary' : 'primary'} size="sm">
          <Link href={copy.href}>{copy.cta}</Link>
        </Button>
        <Link href="/shield" className="text-label font-semibold underline">
          How it works
        </Link>
      </div>
    </section>
  );
}
