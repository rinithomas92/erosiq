import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { CompatibilityMap } from '@/components/connection/compatibility-map';
import { FreeResultView } from '@/components/results/free-result';
import { Analyzing, CancelConnection, InviteLinkCard, RequestCard, YourPart } from '@/components/connection/connection-parts';
import { TwoCups } from '@/components/art/line-art';
import { ReminderCard } from '@/components/connection/reminder-card';
import { StepTracker, stepsOf } from '@/components/connection/step-tracker';
import { BackLink } from '@/components/ui/back-link';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/profile/avatar';
import { requireProfile } from '@/server/auth/session';
import { BillCard } from '@/components/connection/bill-card';
import { MomentPage, PairBanner, ThemeMoment } from '@/components/theme/theme-slots';
import { getConnection, photoUrlFor } from '@/server/loaders/connections';
import { billFor } from '@/server/loaders/payments';
import { ConnectionSafety, WaitingForVerification } from '@/components/shield/connection-safety';
import { connectionShield } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Connection' };
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const date = (d: Date | null) => (d ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(d) : '');

function ago(d: Date): string {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

// 19–21 · Connection page /c/:id (wireframes 19–21). One page for both people, with the step tracker on top:
// waiting to join, your part, review and confirm, waiting for your partner, analysing, then the free map.
const TRACKED = ['invite-sent', 'answering', 'review', 'waiting-partner', 'analyzing', 'failed', 'map-ready'];
export default async function ConnectionPage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ user, profile }, c] = await Promise.all([requireProfile(), getConnection(id)]);
  if (!c) notFound();
  // ErosShield: the assessment steps of a connection need both people Passed. An unverified person goes to verification first
  // (this is where an accepted invitee lands); a verified person whose partner is still verifying sees a waiting card.
  const shield = await connectionShield(user.id, id);
  const needsShield = ['answering', 'review', 'waiting-partner'].includes(c.status);
  if (needsShield && shield && !shield.mine.passed) redirect('/shield/verify');
  const partnerPending = needsShield && shield !== null && !shield.theirs.passed;
  const name = c.name ?? (c.erosId ? c.erosId : 'the person you invited');
  const bill = c.status === 'map-ready' && c.free ? await billFor(id) : null;
  const title = c.status === 'request-sent' ? `Request sent to ${c.erosId}` : c.name ? `You & ${c.name}` : 'Your invitation';

  return (
    <div className="flex flex-col gap-7">
      <BackLink href="/home" className="mb-0">Back to home</BackLink>
      {c.status !== 'map-ready' && c.status !== 'analyzing' && c.status !== 'failed' && (
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex">
            <Avatar avatarKey={profile.avatarKey} name={profile.firstName} size={56} photoUrl={photoUrlFor(profile.photoKey)} />
            {c.avatarKey && <Avatar avatarKey={c.avatarKey} name={c.name} size={56} photoUrl={c.photoUrl} className="-ml-5 border-[3px] border-page" />}
          </span>
          <div>
            <Eyebrow>Connection · started {date(c.createdAt)}</Eyebrow>
            <h1 className="font-display text-h1 font-normal">{title}</h1>
          </div>
        </div>
      )}

      {TRACKED.includes(c.status) && !(c.status === 'map-ready' && c.free) && <StepTracker steps={stepsOf(c, c.unlocked)} partnerName={c.name ?? 'Your partner'} />}

      {c.status === 'map-ready' && c.free && (
        <FreeResultView free={c.free} me={profile.firstName} them={name} sessionId={c.id} unlocked={c.unlocked} date={date(c.map?.createdAt ?? null)} stepper={<StepTracker steps={stepsOf(c, c.unlocked)} partnerName={c.name ?? 'Your partner'} />} billCard={bill ? <BillCard sessionId={c.id} bill={bill} meName={profile.firstName} partnerName={name} /> : undefined} />
      )}
      {c.status === 'map-ready' && !c.free && c.map && <CompatibilityMap map={c.map} partnerName={name} sessionId={c.id} />}
      {(c.status === 'analyzing' || c.status === 'failed') && <Analyzing name={name} failed={c.status === 'failed'} sessionId={c.id} />}
      {c.status === 'request-received' && <RequestCard sessionId={c.id} name={name} />}

      {(c.status === 'invite-sent' || c.status === 'invite-expired' || c.status === 'request-sent') && (
        <div className="flex flex-wrap items-start gap-7">
          <MomentPage />
          <PairBanner className="w-full" />
          <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-3 rounded-card border border-line bg-surface p-6 sm:p-7" aria-labelledby="h">
            <h2 id="h" className="font-display text-h2 font-normal">
              {c.status === 'invite-expired' ? 'This invitation has expired' : c.status === 'request-sent' ? 'Waiting for an answer' : `Waiting for ${name} to join`}
            </h2>
            <p className="text-muted">
              {c.status === 'invite-expired'
                ? 'Links work for 14 days. Cancel this one and send a fresh invitation whenever you like.'
                : c.status === 'request-sent'
                  ? 'If that ID belongs to someone on ErosIQ, they’ll see your request on their home page. You can start your own part meanwhile.'
                  : 'They haven’t opened your invitation yet. You can share the link again or cancel. Meanwhile, your own assessment is ready to go.'}
            </p>
            <ThemeMoment name="waiting" className="items-start" />
          </section>
          <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            {c.status !== 'request-sent' && <InviteLinkCard sessionId={c.id} />}
            <CancelConnection sessionId={c.id} />
          </aside>
        </div>
      )}

      {(c.status === 'answering' || c.status === 'review') && c.part && (
        <div className="flex flex-wrap items-start gap-7">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
            {c.status === 'review' && !partnerPending && (
              <section aria-labelledby="rv" className="flex flex-col items-start gap-3 rounded-card border border-l-4 border-line border-l-accent bg-surface p-6">
                <h2 id="rv" className="font-display text-[24px] heading-weight">
                  Your part is done
                </h2>
                <p className="text-muted">Look over your answers by section, change anything you like, then confirm. {name} never sees them.</p>
                <Button asChild>
                  <Link href={`/c/${c.id}/review`}>Review and confirm</Link>
                </Button>
              </section>
            )}
            {partnerPending ? <WaitingForVerification meDone partnerName={name} /> : <YourPart detail={c} name={name} />}
          </div>
          <WhatsNext name={name} />
        </div>
      )}

      {c.status === 'waiting-partner' && (
        <div className="flex flex-wrap items-start gap-7">
          <div className="min-w-0 flex-[999_1_560px]">
            <MomentPage />
            <ReminderCard name={name} joined={c.joinedAt ? ago(c.joinedAt) : null} />
          </div>
          <WhatsNext name={name} />
        </div>
      )}

      {(c.status === 'declined' || c.status === 'ended') && (
        <section className="flex max-w-[640px] flex-col gap-3">
          <h2 className="font-display text-h2 font-normal">{c.status === 'declined' ? `${name} chose not to take part` : 'This connection is no longer available'}</h2>
          <p className="text-muted">Nothing either of you answered was shared. Your assessment stays yours for other connections.</p>
          <TwoCups size={180} />
        </section>
      )}
      {shield && ['answering', 'review', 'waiting-partner', 'analyzing', 'failed', 'map-ready'].includes(c.status) && (
        <ConnectionSafety sessionId={c.id} partnerName={c.name ?? 'Your partner'} mine={shield.mine} theirs={shield.theirs} blocked={shield.blocked} intro={shield.intro} canReport />
      )}
      {['invite-sent', 'answering', 'review', 'waiting-partner'].includes(c.status) && (
        <div className="mt-4 border-t border-line pt-6">
          <CancelConnection sessionId={c.id} label="Need to stop? Cancel this connection" />
        </div>
      )}
    </div>
  );
}

/** Right-hand column while a connection is open: the three steps that come next (UI brief 16.1). */
function WhatsNext({ name }: { name: string }) {
  const steps = ['You review and confirm your answers', `${name} finishes their part`, 'Results open for both of you'];
  return (
    <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-card border border-line bg-surface p-6">
      <Eyebrow className="mb-0">What happens next</Eyebrow>
      <ol className="flex flex-col gap-3 text-base">
        {steps.map((s, i) => (
          <li key={s} className="flex items-start gap-3">
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-ctl text-small font-semibold">
              {i + 1}
            </span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
      <p className="text-[14px] text-muted">Nothing either of you answered is shared with the other.</p>
    </aside>
  );
}
