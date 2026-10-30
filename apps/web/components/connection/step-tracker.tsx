import { Check } from 'lucide-react';
import type { ConnectionView } from '@/server/loaders/connections';
import { cn } from '@/lib/utils';

// The journey both people see on /c/:id: Invite accepted, Complete assessment, Review and confirm, Results, Report.
// Each person's own status and the partner's are shown as done / not yet only, with words as well as icons; nothing
// about the partner's answers or how far along they are. A line joins the steps; the current step has a ring.

type Who = { me: boolean; partner: boolean };
interface Step {
  key: string;
  label: string;
  /** Per-person steps show both people; shared steps just done / not yet. */
  who?: Who;
  done: boolean;
}

export function stepsOf(c: Pick<ConnectionView, 'status' | 'progress' | 'joinedAt'>, unlocked: boolean): Step[] {
  const past = c.status === 'analyzing' || c.status === 'failed' || c.status === 'map-ready';
  const p = c.progress;
  const assessment: Who = past ? { me: true, partner: true } : { me: p?.me.assessment ?? false, partner: p?.partner.assessment ?? false };
  const confirm: Who = past ? { me: true, partner: true } : { me: p?.me.confirmed ?? false, partner: p?.partner.confirmed ?? false };
  return [
    { key: 'accepted', label: 'Invite accepted', done: Boolean(c.joinedAt) },
    { key: 'assessment', label: 'Complete assessment', who: assessment, done: assessment.me && assessment.partner },
    { key: 'confirm', label: 'Review and confirm', who: confirm, done: confirm.me && confirm.partner },
    { key: 'results', label: 'Results', done: c.status === 'map-ready' },
    { key: 'report', label: 'Report', done: unlocked },
  ];
}

/** One 13px meta line per step: "Both done", or who is still to go. */
function meta(s: Step, i: number, current: number, partnerName: string): string {
  if (s.who) {
    if (s.who.me && s.who.partner) return 'Both done';
    if (s.who.me) return `${partnerName}: not yet`;
    if (s.who.partner) return 'You: not yet';
    return 'Neither yet';
  }
  return s.done ? 'Done' : i === current ? 'Up next' : 'Not yet';
}

export function StepTracker({ steps, partnerName }: { steps: Step[]; partnerName: string }) {
  const current = steps.findIndex((s) => !s.done);
  return (
    <nav aria-label="Where this connection is" className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <ol className="grid gap-4 sm:grid-cols-5 sm:gap-0">
        {steps.map((s, i) => (
          <li key={s.key} aria-current={i === current ? 'step' : undefined} className="relative flex gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center">
            {i > 0 && <span aria-hidden className={cn('absolute top-4 right-1/2 hidden h-0.5 w-full sm:block', s.done || i === current ? 'bg-accent' : 'bg-line/30')} />}
            <span
              aria-hidden
              className={cn(
                'relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 text-small font-bold',
                s.done ? 'border-accent bg-accent text-on-action' : i === current ? 'border-accent bg-accent text-on-action ring-4 ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]' : 'border-line bg-surface text-muted',
              )}
            >
              {s.done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cn('text-label', i === current ? 'font-bold' : 'font-semibold')}>{s.label}</span>
              <span className="text-[13px] text-muted">{meta(s, i, current, partnerName)}</span>
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
