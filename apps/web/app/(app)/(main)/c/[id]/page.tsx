import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CompatibilityMap } from '@/components/connection/compatibility-map';
import { FreeResultView } from '@/components/results/free-result';
import { Analyzing, CancelConnection, InviteLinkCard, RequestCard, Timeline, YourPart } from '@/components/connection/connection-parts';
import { Avatar } from '@/components/profile/avatar';
import { requireProfile } from '@/server/auth/session';
import { BillCard } from '@/components/connection/bill-card';
import { MomentPage, PairBanner, ThemeMoment } from '@/components/theme/theme-slots';
import { getConnection, photoUrlFor, type ConnectionDetail } from '@/server/loaders/connections';
import { billFor } from '@/server/loaders/payments';

export const metadata: Metadata = { title: 'Connection' };
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const date = (d: Date | null) => (d ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(d) : '');

function steps(c: ConnectionDetail, name: string) {
  const joined = Boolean(c.joinedAt);
  const mineDone = c.part ? c.part.assessment === 'submitted' && c.part.questions.every((q) => !q.required || q.answer) : false;
  const s: { label: string; note: string; state: 'done' | 'now' | 'next' }[] = [
    { label: c.role === 'inviter' ? 'Invitation created' : `${name} invited you`, note: date(c.createdAt), state: 'done' },
    {
      label: c.role === 'inviter' ? `${name} joined` : 'You joined',
      note: joined ? date(c.joinedAt) : 'Waiting for them to open your invitation',
      state: joined ? 'done' : 'now',
    },
    { label: 'Your part', note: mineDone ? 'Done' : 'Your assessment and a few questions about this connection', state: !joined ? 'next' : mineDone ? 'done' : 'now' },
    { label: `${name}’s part`, note: 'In progress — we never show how far along they are', state: joined && mineDone ? 'now' : 'next' },
    { label: 'Your shared Compatibility Map', note: 'You both see the same map', state: 'next' },
  ];
  return s;
}

// 19–21 · Connection page /c/:id (wireframes 19–21): waiting, your part, analyzing, then the free map.
export default async function ConnectionPage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ profile }, c] = await Promise.all([requireProfile(), getConnection(id)]);
  if (!c) notFound();
  const name = c.name ?? (c.erosId ? c.erosId : 'the person you invited');
  const bill = c.status === 'map-ready' && c.free ? await billFor(id) : null;
  const title = c.status === 'request-sent' ? `Request sent to ${c.erosId}` : c.name ? `You & ${c.name}` : 'Your invitation';

  return (
    <div className="flex flex-col gap-7">
      <Link href="/home" className="self-start font-semibold underline">
        ← All connections
      </Link>
      {c.status !== 'map-ready' && c.status !== 'analyzing' && c.status !== 'failed' && (
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex">
            <Avatar avatarKey={profile.avatarKey} name={profile.firstName} size={56} photoUrl={photoUrlFor(profile.photoKey)} />
            {c.avatarKey && <Avatar avatarKey={c.avatarKey} name={c.name} size={56} photoUrl={c.photoUrl} className="-ml-5 border-[3px] border-page" />}
          </span>
          <div>
            <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Connection</p>
            <h1 className="font-display text-h1 font-normal">{title}</h1>
          </div>
        </div>
      )}

      {c.status === 'map-ready' && c.free && (
        <FreeResultView free={c.free} me={profile.firstName} them={name} sessionId={c.id} unlocked={c.unlocked} date={date(c.map?.createdAt ?? null)} billCard={bill ? <BillCard sessionId={c.id} bill={bill} meName={profile.firstName} partnerName={name} /> : undefined} />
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
            <Timeline steps={steps(c, name)} />
          </section>
          <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
            {c.status !== 'request-sent' && <InviteLinkCard sessionId={c.id} />}
            <CancelConnection sessionId={c.id} />
          </aside>
        </div>
      )}

      {c.status === 'answering' && c.part && (
        <div className="flex flex-wrap items-start gap-7">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
            <YourPart detail={c} name={name} />
          </div>
          <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 rounded-card border border-line bg-surface p-6">
            <h2 className="font-display text-title font-medium">Where things are</h2>
            <Timeline steps={steps(c, name)} />
            <CancelConnection sessionId={c.id} />
          </aside>
        </div>
      )}

      {(c.status === 'declined' || c.status === 'ended') && (
        <section className="flex max-w-[640px] flex-col gap-3">
          <h2 className="font-display text-h2 font-normal">{c.status === 'declined' ? `${name} chose not to take part` : 'This connection is no longer available'}</h2>
          <p className="text-muted">Nothing either of you answered was shared. Your assessment stays yours for other connections.</p>
        </section>
      )}
    </div>
  );
}
