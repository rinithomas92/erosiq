import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, Flag, IdCard, MailCheck, ScanFace, ScanSearch, ShieldAlert, ShieldCheck, Smartphone, UserPlus, Video } from 'lucide-react';
import { BADGES, SHIELD_FLOW, SHIELD_LAYERS, SHIELD_MODES, SHIELD_NAME, SHIELD_OUTCOMES, SHIELD_SUB, SHIELD_TAGLINE, SHIELD_WHO_SEES } from '@erosiq/content';
import { CafeDate } from '@/components/art/cafe-date';
import { BadgeDisclaimer, BadgeSeal } from '@/components/shield/badges';
import { ThemedShield } from '@/components/theme/shield-slots';
import { Button } from '@/components/ui/button';
import { MomentPage } from '@/components/theme/theme-slots';
import { cn } from '@/lib/utils';
import { shieldPolicy } from '@/server/shield/policy';

export const metadata: Metadata = {
  title: 'ErosShield',
  description: 'How ErosShield verifies people before the compatibility assessment: six layers, three badges, and who sees what.',
};

const LAYER_ICONS = { contact: Smartphone, live: ScanFace, identity: IdCard, fraud: ScanSearch, video: Video, safety: Flag } as const;
const FLOW_ICONS = { register: UserPlus, contact: MailCheck, live: ScanFace, fraud: ShieldAlert } as const;

// The ErosShield explainer (reference: important documents/erosshield-reference.jpeg): the six layers, the steps before the
// compatibility test, the three badges and the disclaimer, and how strict verification is. Public, no sign-in.
export default function ShieldExplainerPage() {
  const mode = shieldPolicy().mode;
  return (
    <div className="flex flex-col gap-10 px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      <MomentPage />
      <header className="mx-auto flex w-full max-w-[1100px] flex-col items-center gap-6 rounded-card border border-line bg-surface p-6 text-center sm:flex-row sm:p-10 sm:text-left">
        <div className="flex flex-1 flex-col gap-3">
          <p className="ui-label">{SHIELD_TAGLINE}</p>
          <h1 className="font-display text-h1 font-normal">{SHIELD_NAME}</h1>
          <p className="text-lead text-muted">{SHIELD_SUB}</p>
          <div className="flex flex-wrap justify-center gap-3 sm:justify-start">
            <Button asChild>
              <Link href="/shield/verify">Start verification</Link>
            </Button>
          </div>
        </div>
        <ThemedShield unlocked label="The ErosShield emblem" className="w-40 shrink-0 sm:w-48" />
      </header>

      <div className="mx-auto grid w-full max-w-[1100px] gap-6 lg:grid-cols-[1.25fr_1fr]">
        <section aria-labelledby="layers" className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 id="layers" className="flex items-center gap-3 font-display text-h2 font-normal">
            <ShieldCheck aria-hidden className="size-8" strokeWidth={1.6} /> 6 layers of protection
          </h2>
          <ol className="flex flex-col divide-y divide-(--divider)">
            {SHIELD_LAYERS.map((l) => {
              const Icon = LAYER_ICONS[l.id];
              return (
                <li key={l.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="sh-seal grid size-12 shrink-0 place-items-center">
                    <Icon aria-hidden className="size-6" strokeWidth={1.7} />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-bold">
                      {l.n}. {l.title}
                    </h3>
                    <p className="text-muted">{l.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="flow" className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6 sm:p-8">
            <h2 id="flow" className="font-display text-h2 font-normal">
              Before the compatibility test
            </h2>
            <ol className="flex flex-col items-stretch gap-2">
              {SHIELD_FLOW.map((s, i) => {
                const Icon = FLOW_ICONS[s.id];
                return (
                  <li key={s.id} className="flex flex-col items-center gap-2">
                    <div className="flex w-full items-center gap-3 rounded-panel border border-line bg-tint px-4 py-3">
                      <Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.7} />
                      <div className="flex flex-col">
                        <span className="font-semibold">{s.title}</span>
                        <span className="text-small text-muted">{s.text}</span>
                      </div>
                    </div>
                    {i < SHIELD_FLOW.length - 1 && <ArrowDown aria-hidden className="size-5 text-muted" />}
                  </li>
                );
              })}
              <li className="flex flex-col items-center gap-2">
                <ArrowDown aria-hidden className="size-5 text-muted" />
                <div className="grid w-full gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1 rounded-panel border-2 border-fg bg-surface px-4 py-3">
                    <span className="flex items-center gap-2 font-bold">
                      <ShieldCheck aria-hidden className="size-5" /> {SHIELD_OUTCOMES.passed.title}
                    </span>
                    <span className="text-small text-muted">{SHIELD_OUTCOMES.passed.text}</span>
                  </div>
                  <div className="flex flex-col gap-1 rounded-panel border-2 border-dashed border-fg bg-surface px-4 py-3">
                    <span className="flex items-center gap-2 font-bold">
                      <ShieldAlert aria-hidden className="size-5" /> {SHIELD_OUTCOMES.review.title}
                    </span>
                    <span className="text-small text-muted">{SHIELD_OUTCOMES.review.text}</span>
                  </div>
                </div>
              </li>
            </ol>
          </section>

          <section aria-labelledby="badges" className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6 sm:p-8">
            <h2 id="badges" className="font-display text-h2 font-normal">
              Verification badges
            </h2>
            <p className="text-muted">Three clear levels of trust, not just one “verified” badge.</p>
            <ul className="flex flex-col gap-3">
              {BADGES.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-panel border border-line px-4 py-3">
                  <BadgeSeal id={b.id} on />
                  <div className="flex flex-col">
                    <span className="font-bold">{b.title}</span>
                    <span className="text-small text-muted">{b.text}</span>
                  </div>
                </li>
              ))}
            </ul>
            <BadgeDisclaimer className="rounded-panel border border-line bg-tint px-4 py-3" />
            <p className="text-small text-muted">{SHIELD_WHO_SEES}</p>
          </section>
        </div>
      </div>

      <section aria-labelledby="strict" className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 rounded-card border border-line bg-surface p-6 sm:flex-row sm:items-center sm:p-10">
        <div className="flex flex-1 flex-col gap-4">
          <h2 id="strict" className="font-display text-h2 font-normal">
            How strict is ErosIQ verification?
          </h2>
          <ul className="flex flex-col gap-2" aria-label="Verification levels">
            {(Object.keys(SHIELD_MODES) as (keyof typeof SHIELD_MODES)[]).map((m) => (
              <li key={m} className={cn('flex items-center gap-3 rounded-panel border px-4 py-3', m === mode ? 'border-2 border-(--selected-border) bg-(--selected-fill) text-(--selected-text)' : 'border-line')}>
                <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2', m === mode ? 'border-current' : 'border-ctl')}>
                  {m === mode && <span className="size-2.5 rounded-full bg-current" />}
                </span>
                <span className="font-semibold">{SHIELD_MODES[m]}</span>
                {m === mode && <span className="ml-auto text-small font-bold">In use</span>}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto w-full max-w-[360px] sm:w-[360px]">
          <CafeDate title="Two people on a café date under string lights" />
        </div>
      </section>
    </div>
  );
}
