import { Check } from 'lucide-react';
import type { ConnectionView } from '@/server/loaders/connections';
import { cn } from '@/lib/utils';

// The journey both people see on /c/:id: Invite accepted, Complete assessment, Review and confirm, Results, Report.
// Each person's own status and the partner's are shown as done / not yet only, with words as well as icons; nothing
// about the partner's answers or how far along they are.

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

const yes = 'Done';
const no = 'Not yet';

export function StepTracker({ steps, partnerName }: { steps: Step[]; partnerName: string }) {
  const current = steps.findIndex((s) => !s.done);
  return (
    <nav aria-label="Where this connection is" className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <ol className="grid gap-4 sm:grid-cols-5 sm:gap-3">
        {steps.map((s, i) => (
          <li key={s.key} aria-current={i === current ? 'step' : undefined} className="flex gap-3 sm:flex-col sm:gap-2">
            <span
              aria-hidden
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-full border-2 text-small font-bold',
                s.done ? 'border-action bg-action text-on-action' : i === current ? 'border-sel-border bg-sel text-on-sel' : 'border-ctl text-muted',
              )}
            >
              {s.done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <b className={cn('text-label', i === current && 'underline underline-offset-4')}>{s.label}</b>
              {s.who ? (
                <>
                  <span className="text-small text-muted">
                    You: {s.who.me ? yes : no}
                  </span>
                  <span className="text-small text-muted">
                    {partnerName}: {s.who.partner ? yes : no}
                  </span>
                </>
              ) : (
                <span className="text-small text-muted">{s.done ? yes : i === current ? 'Up next' : no}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
