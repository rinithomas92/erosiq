import type { Metadata } from 'next';
import Link from 'next/link';
import { Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErosIdChip } from '@/components/connection/eros-id-chip';
import { InviteEntry } from '@/components/connection/invite-entry';
import { requireProfile } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Home' };

// 17 · Home / Connections  /home (Branding wireframe 17), empty state until sessions exist.
// TODO(technical architecture §Build plan step 5; Milestone 5): connection rows with status and one action.
// TODO(technical architecture §Build plan step 4; Milestone 4): real assessment status and version.
export default async function HomePage() {
  const { profile } = await requireProfile();
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="connections" className="flex min-w-0 flex-col gap-3">
        <h1 className="animate-fade-up font-display text-h1 font-normal">Hi {profile.firstName}</h1>
        <h2 id="connections" className="text-title font-semibold">
          Your connections
        </h2>
        <div className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-7">
          <p className="text-lead">No connections yet. Invite someone you know to see where you align.</p>
          <InviteEntry inviteUrl={null} erosId={profile.erosId} trigger={<Button variant="secondary">Invite someone</Button>} />
        </div>
      </section>

      <aside className="flex min-w-0 flex-col gap-5">
        <section aria-labelledby="my-assessment" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">My assessment</p>
          <h2 id="my-assessment" className="flex items-center gap-2 text-title font-semibold">
            <Circle aria-hidden className="size-5" strokeWidth={1.8} />
            Not started
          </h2>
          <p className="text-label text-muted">About [15–20] minutes. Saves as you go, so you can stop anytime.</p>
          <Button asChild variant="secondary" size="sm" className="self-start">
            <Link href="/assessment">Start my assessment</Link>
          </Button>
        </section>
        <section aria-labelledby="eros-id" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <h2 id="eros-id" className="text-small font-bold tracking-[0.08em] text-muted uppercase">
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
