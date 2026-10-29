import type { Metadata } from 'next';
import Link from 'next/link';
import { Circle, CircleCheck, CircleDashed } from 'lucide-react';
import { t } from '@erosiq/content';
import { Button } from '@/components/ui/button';
import { ErosIdChip } from '@/components/connection/eros-id-chip';
import { InviteEntry } from '@/components/connection/invite-entry';
import { requireProfile } from '@/server/auth/session';
import { getEditorState } from '@/server/loaders/assessment';
import { listConnections, type ConnectionView } from '@/server/loaders/connections';
import { ConnectionStatus, type ConnectionStatusKind } from '@/components/connection/connection-status';
import { Avatar } from '@/components/profile/avatar';
import { Updates } from '@/components/connection/updates';
import { CoupleEarphones, CoupleWalk } from '@/components/theme/couple-art';
import { MomentPage } from '@/components/theme/theme-slots';
import { homeUpdates } from '@/server/loaders/account';
import { isPartComplete, PARTS } from '@/lib/assessment/flow';

export const metadata: Metadata = { title: 'Home' };

// 17 · Home / Connections  /home (Branding wireframe 17), empty state until sessions exist.
export default async function HomePage() {
  const [{ profile }, s, connections, updates] = await Promise.all([requireProfile(), getEditorState(), listConnections(), homeUpdates()]);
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
        <h2 id="connections" className="font-display text-title font-medium">
          Your connections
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
          <ul className="flex flex-col gap-3">
            {connections.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.id}`} className="flex items-center gap-4 rounded-card border border-line bg-surface p-5 hover:bg-tint">
                  <Avatar avatarKey={c.avatarKey ?? 'avatar-05'} name={c.name ?? '?'} size={48} photoUrl={c.photoUrl} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <b className="truncate text-lg">
                      {c.name ?? c.erosId ?? 'Your invitation'} <span className="text-label font-normal text-muted">· {c.code}</span>
                    </b>
                    <ConnectionStatus kind={kindOf(c, s.status === 'COMPLETED')} partnerName={c.name ?? 'They'} />
                  </span>
                  <span aria-hidden className="rounded-button border-2 border-ctl px-4 py-2 text-label font-semibold">
                    {ctaOf(c)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <CoupleWalk className="mx-auto mt-4 max-w-[200px]" />
          </>
        ) : (
          <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-7">
            <MomentPage />
            <CoupleEarphones className="max-w-[200px]" />
            <p className="text-lead">No connections yet. Invite someone you know to see where you align.</p>
            <InviteEntry erosId={profile.erosId} trigger={<Button variant="secondary">Invite someone</Button>} />
          </div>
        )}
      </section>

      <aside className="flex min-w-0 flex-col gap-5">
        <Updates items={updates} />
        <section aria-labelledby="my-assessment" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <p className="text-small font-bold ui-label">My assessment</p>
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
