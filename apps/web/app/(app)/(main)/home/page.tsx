import type { Metadata } from 'next';
import Link from 'next/link';
import { Circle, CircleCheck, CircleDashed } from 'lucide-react';
import { t } from '@erosiq/content';
import { Mail } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { StatusChip } from '@/components/ui/status-chip';
import { cn } from '@/lib/utils';
import { ErosIdChip } from '@/components/connection/eros-id-chip';
import { InviteEntry } from '@/components/connection/invite-entry';
import { requireProfile } from '@/server/auth/session';
import { getEditorState } from '@/server/loaders/assessment';
import { listConnections, type ConnectionView } from '@/server/loaders/connections';
import { ConnectionStatus, type ConnectionStatusKind } from '@/components/connection/connection-status';
import { Avatar } from '@/components/profile/avatar';
import { Updates } from '@/components/connection/updates';
import { CafeChat, Envelope } from '@/components/art/line-art';
import { MomentPage } from '@/components/theme/theme-slots';
import { homeUpdates } from '@/server/loaders/account';
import { ShieldHomeCard } from '@/components/shield/home-card';
import { ownBadges, ownShield } from '@/server/loaders/shield';
import { isPartComplete, PARTS } from '@/lib/assessment/flow';

export const metadata: Metadata = { title: 'Home' };

// 17 · Home / Connections  /home (Branding wireframe 17), empty state until sessions exist.
export default async function HomePage() {
  const [{ user, profile }, s, connections, updates] = await Promise.all([requireProfile(), getEditorState(), listConnections(), homeUpdates()]);
  const [shield, badges] = await Promise.all([ownShield(user.id), ownBadges(user.id)]);
  const ctx = { answers: s.answers, intention: s.intention, branches: s.branches };
  const partsDone = PARTS.filter((p) => isPartComplete(p.slug, ctx)).length;
  const card = s.draft
    ? {
        Icon: CircleDashed,
        title: s.current ? `Version ${s.current.versionNo} · editing version ${s.draft.versionNo}` : 'In progress',
        text: `${partsDone} of ${PARTS.length} parts done. Saves as you go, so you can stop anytime.`,
        cta: 'Continue my assessment',
        href: '/assessment',
      }
    : s.current
      ? { Icon: CircleCheck, title: `Complete · version ${s.current.versionNo}`, text: 'Reused for every connection. Update it anytime; past results won’t change.', cta: 'View my assessment', href: '/assessment/me' }
      : { Icon: Circle, title: 'Not started', text: 'About [15–20] minutes. Saves as you go, so you can stop anytime.', cta: 'Start my assessment', href: '/assessment' };
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="connections" className="flex min-w-0 flex-col gap-3">
        <h1 className="animate-fade-up font-display text-h1 font-normal">Hi {profile.firstName}</h1>
        <p className="text-base text-muted">{summary(connections)}</p>
        <h2 id="connections" className="mt-4 font-display text-title font-medium">
          Your connections{connections.length ? ` (${connections.length})` : ''}
        </h2>
        {connections.filter((c) => c.bill === 'PARTNER_PAID_HALF').map((c) => (
          <section key={`half-${c.id}`} aria-label="Your half needed" className="flex flex-wrap items-center justify-between gap-4 rounded-card border-2 border-premium bg-surface p-5">
            <p className="min-w-0 flex-1 basis-[16rem] text-lead">{t('PAY.HALF.NEEDED', { partner: c.name ?? 'Your partner' })}</p>
            <Button asChild variant="premium" size="sm">
              <Link href={`/c/${c.id}/unlock`}>Pay my half</Link>
            </Button>
          </section>
        ))}
        {connections.length ? (
          <>
          {GROUPS.map((g) => {
            const rows = connections.filter((c) => groupOf(c) === g.key);
            if (!rows.length) return null;
            return (
              <div key={g.key} className="flex flex-col gap-3">
                <Eyebrow className="mt-2 mb-0">{g.label}</Eyebrow>
                <ul className="flex flex-col gap-3">
                  {rows.map((c) => {
                    const pending = c.status === 'invite-sent' || c.status === 'invite-expired' || c.status === 'request-sent';
                    return (
                      <li key={c.id}>
                        <Link href={`/c/${c.id}`} className="flex items-center gap-4 rounded-card border border-line bg-surface p-5 hover:bg-tint">
                          {pending ? (
                            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-dashed border-ctl text-muted">
                              <Mail className="size-5" strokeWidth={1.8} />
                            </span>
                          ) : (
                            <Avatar avatarKey={c.avatarKey ?? 'avatar-05'} name={c.name ?? '?'} size={48} photoUrl={c.photoUrl} />
                          )}
                          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <b className="truncate text-lg">{pending && c.status !== 'request-sent' ? `Invitation to ${c.name ?? 'someone'}` : (c.name ?? c.erosId ?? 'Your invitation')}</b>
                            <span className="flex flex-wrap items-center gap-2">
                              <StatusChip tone={g.key === 'ready' ? 'good' : g.key === 'needs' ? 'accent' : 'neutral'}>{chipOf(c)}</StatusChip>
                              <span className="text-[13px] text-muted">{ago(c.joinedAt ?? c.createdAt)}</span>
                            </span>
                            <span className="sr-only">
                              <ConnectionStatus kind={kindOf(c, s.status === 'COMPLETED')} partnerName={c.name ?? 'They'} />
                            </span>
                          </span>
                          <span aria-hidden className={cn(buttonVariants({ variant: g.key === 'waiting' ? 'secondary' : 'primary', size: 'sm' }), 'shrink-0')}>
                            {ctaOf(c)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          <div className="mt-4 flex flex-wrap items-center gap-5 rounded-[20px] border border-dashed border-ctl p-5">
            <Envelope size={120} className="shrink-0" />
            <p className="min-w-0 flex-1 basis-[14rem] text-base">Curious how you line up with someone else?</p>
            <InviteEntry erosId={profile.erosId} trigger={<Button size="sm">Invite someone</Button>} />
          </div>
          </>
        ) : (
          <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-7">
            <MomentPage />
            <CafeChat title="Two people chatting over coffee" size={260} draw />
            <p className="text-lead">No connections yet. Invite someone you know to see where you align.</p>
            <InviteEntry erosId={profile.erosId} trigger={<Button variant="secondary">Invite someone</Button>} />
          </div>
        )}
      </section>

      <aside className="flex min-w-0 flex-col gap-5">
        <Updates items={updates} />
        <ShieldHomeCard level={shield?.level ?? 'NOT_STARTED'} badges={badges} />
        <section aria-labelledby="my-assessment" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <Eyebrow className="mb-0">My assessment</Eyebrow>
          <h2 id="my-assessment" className="flex items-center gap-2 font-display text-title font-medium">
            <card.Icon aria-hidden className="size-5" strokeWidth={1.8} />
            {card.title}
          </h2>
          <p className="text-label text-muted">{card.text}</p>
          <Button asChild variant="secondary" size="sm" className="self-start">
            <Link href={card.href}>{card.cta}</Link>
          </Button>
        </section>
        <section aria-labelledby="eros-id" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <h2 id="eros-id" className="text-small font-bold ui-label">
            Your ErosIQ ID
          </h2>
          <div className="self-start">
            <ErosIdChip erosId={profile.erosId} />
          </div>
          <p className="text-label text-muted">People already on ErosIQ will use this to add you. It shows nothing else about you.</p>
        </section>
      </aside>
    </div>
  );
}

const GROUPS = [
  { key: 'needs', label: 'Needs you' },
  { key: 'ready', label: 'Ready' },
  { key: 'waiting', label: 'Waiting' },
] as const;

/** Sorted by what the person has to do: needs a reply or action, then results ready, then waiting on them. */
function groupOf(c: ConnectionView): 'needs' | 'ready' | 'waiting' {
  if (c.status === 'map-ready') return c.bill === 'PARTNER_PAID_HALF' ? 'needs' : 'ready';
  if (['request-received', 'answering', 'review', 'failed', 'invite-expired'].includes(c.status)) return 'needs';
  return 'waiting';
}

function chipOf(c: ConnectionView): string {
  switch (c.status) {
    case 'request-received':
      return 'Wants to compare';
    case 'invite-sent':
      return 'Invite not opened';
    case 'invite-expired':
      return 'Invite expired';
    case 'request-sent':
      return 'Request sent';
    case 'answering':
      return 'Your part is open';
    case 'review':
      return 'Review and confirm';
    case 'waiting-partner':
      return 'Waiting for them';
    case 'analyzing':
      return 'Putting it together';
    case 'failed':
      return 'Needs another try';
    case 'map-ready':
      return c.bill === 'PAID' ? 'Report ready' : c.bill === 'PARTNER_PAID_HALF' ? 'Your half needed' : c.bill === 'I_PAID_HALF' ? 'Waiting for their half' : 'Results ready';
    case 'declined':
      return 'Not taking part';
    default:
      return 'Ended';
  }
}

function ago(d: Date): string {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

function summary(cs: ConnectionView[]): string {
  const needs = cs.filter((c) => groupOf(c) === 'needs').length;
  const ready = cs.filter((c) => groupOf(c) === 'ready').length;
  const parts = [];
  if (needs) parts.push(needs === 1 ? '1 person is waiting on you' : `${needs} people are waiting on you`);
  if (ready) parts.push(ready === 1 ? '1 result ready' : `${ready} results ready`);
  return parts.length ? `${parts.join(' · ')}.` : cs.length ? 'Nothing needs you right now.' : 'Invite someone to get started.';
}

/** The one clear button on a connection card: what to do next. */
function ctaOf(c: ConnectionView): string {
  switch (c.status) {
    case 'request-received':
      return 'Respond';
    case 'invite-sent':
      return 'Share invite';
    case 'invite-expired':
      return 'Send a fresh one';
    case 'answering':
      return 'Continue';
    case 'review':
      return 'Review and confirm';
    case 'failed':
      return 'Try again';
    case 'map-ready':
      return c.bill === 'PAID' ? 'Read report' : c.bill === 'PARTNER_PAID_HALF' ? 'Pay my half' : 'See results';
    default:
      return 'View';
  }
}

function kindOf(c: ConnectionView, assessmentDone: boolean): ConnectionStatusKind {
  switch (c.status) {
    case 'request-received':
      return 'request_received';
    case 'request-sent':
      return 'request_sent';
    case 'invite-sent':
      return 'invite_sent';
    case 'invite-expired':
      return 'invite_expired';
    case 'answering':
      return assessmentDone ? 'joined' : 'your_turn';
    case 'review':
      return 'review';
    case 'waiting-partner':
      return 'waiting_partner';
    case 'analyzing':
      return 'analyzing';
    case 'failed':
      return 'failed';
    case 'map-ready':
      return c.bill === 'CHOOSE' ? 'results_ready' : c.bill === 'I_PAID_HALF' ? 'waiting_half' : c.bill === 'PARTNER_PAID_HALF' ? 'partner_paid_half' : c.bill === 'PAID' ? 'story_ready' : 'map_ready';
    case 'declined':
      return 'declined';
    default:
      return 'ended';
  }
}
