'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import type { ItemDef } from '@erosiq/content/item-types';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { InsightNote } from '@/components/ui/insight-note';
import { AgreementScale } from '@/components/assessment/agreement-scale';
import { EndAnchoredScale } from '@/components/assessment/end-anchored-scale';
import { BoundaryLevels, ImportanceControl } from '@/components/assessment/rated-row';
import { QuestionProgress, SavedIndicator } from '@/components/assessment/progress';
import { ConsiderationPanel } from '@/components/connection/consideration-panel';
import { ConnectionStatus, type ConnectionStatusKind } from '@/components/connection/connection-status';
import { BandMeter, ConfidenceMarker, bandText, type BandValue } from '@/components/connection/band-meter';
import { ErosIdChip } from '@/components/connection/eros-id-chip';
import { InviteDialog } from '@/components/connection/invite-dialog';
import { ThemeSwitch } from '@/components/theme/theme-switch';
import { AppHeader } from '@/components/shell/app-header';
import { cn } from '@/lib/utils';

const ROLE_TOKENS = [
  'bg', 'surface', 'tint', 'blush', 'text', 'ink', 'muted', 'line', 'ctl', 'action', 'on-action',
  'sel-bg', 'sel-fg', 'sel-border', 'mark', 'premium', 'on-premium', 'insight', 'on-insight', 'err', 'prog',
] as const;

const BRAND = [
  ['Deep Plum', 'bg-brand-plum'], ['Wine Burgundy', 'bg-brand-burgundy'], ['Dusty Rose', 'bg-brand-rose'],
  ['Soft Blush', 'bg-brand-blush'], ['Warm Ivory', 'bg-brand-ivory'], ['Sage', 'bg-brand-sage'], ['Ink', 'bg-brand-ink'],
] as const;

const STATUSES: ConnectionStatusKind[] = ['invite_sent', 'joined', 'analyzing', 'map_ready', 'reports_ready', 'declined', 'ended'];

const BANDS: BandValue[] = [
  { lower: 'Strong alignment', upper: 'Strong alignment' },
  { lower: 'Moderate alignment', upper: 'Strong alignment' },
  { lower: 'Some alignment', upper: 'Some alignment' },
  null,
];

function item(id: string): ItemDef {
  const it = ITEMS_BY_ID.get(id as never);
  if (!it) throw new Error(`item ${id} missing from generated bank`);
  return it;
}
const labelled = (it: ItemDef) => it.options.filter((o) => o.label !== null).map((o) => ({ code: o.code, label: o.label as string }));

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-6">
      <div>
        <h2 className="text-title font-semibold">{title}</h2>
        {note && <p className="text-label text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function TokenSwatch({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [hex, setHex] = useState('');
  useEffect(() => {
    if (ref.current) setHex(getComputedStyle(ref.current).getPropertyValue(`--${name}`).trim());
  }, [name]);
  return (
    <div className="flex items-center gap-3">
      <span ref={ref} className="size-10 shrink-0 rounded-control border border-line" style={{ background: `var(--${name})` }} />
      <span className="flex flex-col leading-tight">
        <code className="text-small font-semibold">--{name}</code>
        <code className="text-small text-muted uppercase">{hex}</code>
      </span>
    </div>
  );
}

function Panel({ mode }: { mode: 'light' | 'dark' }) {
  const agree = item('1.1');
  const priorities = item('15.1');
  const boundaries = item('12.7');
  const [answer, setAnswer] = useState<string | undefined>('agree');
  const bipolar = item('3.8');
  const [tone, setTone] = useState<string | undefined>(bipolar.options[1]?.code);
  const [imp, setImp] = useState<Record<string, string>>({ INT: 'very-important', PSY: 'essential' });
  const [bnd, setBnd] = useState<Record<string, string>>({ a: 'non-negotiable', d: 'very-important' });

  return (
    <div className={cn(mode === 'dark' ? 'dark' : 'theme-light', 'min-w-0')}>
      <div className="flex flex-col gap-8 rounded-card border border-line bg-page p-5 text-fg sm:p-8">
        <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">{mode} theme</p>

        <Section title="Logo" note="Approved SVGs from the final logo kit. The header lockup is 40px tall and swaps with the theme.">
          <div className="flex flex-wrap items-end gap-8">
            <Logo height={40} />
            <Logo variant="stacked" height={120} />
            <Logo variant="mark" height={56} />
          </div>
        </Section>

        <Section title="Role tokens" note="Copied verbatim from Branding Specifics p.8; --sel-border from the Theme roles table.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ROLE_TOKENS.map((t) => (
              <TokenSwatch key={t} name={t} />
            ))}
          </div>
        </Section>

        <Section title="Brand palette" note="Fixed colours. Rose is never text on Ivory; Burgundy never on Plum.">
          <div className="flex flex-wrap gap-3">
            {BRAND.map(([n, c]) => (
              <span key={n} className="flex flex-col items-center gap-1.5 text-small">
                <span className={cn('size-12 rounded-control border border-line', c)} />
                {n}
              </span>
            ))}
          </div>
        </Section>

        <Section title="Typography" note="Newsreader for display and questions; Source Sans 3 for UI; tabular numerals for figures.">
          <p className="font-display text-hero font-normal tracking-[-0.02em]">Together.</p>
          <p className="font-display text-question font-normal">I need conversations that go beyond small talk.</p>
          <p className="text-report">Report text is 18px at 1.6 line height, held to about seventy characters a line for calm reading.</p>
          <p>Body text is 17px. Labels are 15px. Nothing is smaller than 14px.</p>
          <p className="text-label text-muted">Muted label, 15px</p>
          <p className="tabular text-h2 font-semibold">ER-7K2QF · 0123456789</p>
        </Section>

        <Section title="Buttons" note="48px pills, one primary per view, 3px focus ring. Premium only on the Map upsell and Unlock page.">
          <div className="flex flex-wrap gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="quiet">Quiet</Button>
            <Button size="sm" variant="secondary">
              Small
            </Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-card border-2 border-premium bg-surface p-4">
            <span className="text-small font-bold tracking-[0.08em] text-premium uppercase">Upsell only</span>
            <Button variant="premium">Unlock both reports</Button>
          </div>
        </Section>

        <Section title="Answer option · Agreement scale" note={`Item ${agree.id} from the generated item bank. Rows ≥56px; keys 1–5 select on desktop.`}>
          <QuestionProgress section={agree.sectionName} current={3} total={14} />
          <AgreementScale statement={agree.text} options={labelled(agree)} value={answer} onChange={setAnswer} hotkeys={mode === 'light'} />
          <SavedIndicator state="saved" />
        </Section>

        <Section
          title="End-anchored scale"
          note={`Item ${bipolar.id}: the item bank labels only the ends (D-004). Middle points are unlabelled; screen readers hear "2 of 5".`}
        >
          <EndAnchoredScale
            question={bipolar.text}
            anchors={bipolar.anchors as [string, string]}
            points={bipolar.options.filter((o) => o.special === null).map((o) => o.code)}
            extras={labelled(bipolar).filter((o) => bipolar.options.find((x) => x.code === o.code)?.special)}
            value={tone}
            onChange={setTone}
            hotkeys={false}
          />
        </Section>

        <Section title="Importance control" note={`Item ${priorities.id}: five steps, ties allowed.`}>
          <div>
            {(priorities.rows ?? []).slice(0, 3).map((r) => (
              <ImportanceControl
                key={r.key}
                rowLabel={r.label}
                options={labelled(priorities)}
                value={imp[r.key]}
                onChange={(v) => setImp((s) => ({ ...s, [r.key]: v }))}
              />
            ))}
          </div>
        </Section>

        <Section title="Boundary levels" note={`Item ${boundaries.id}: four levels as words. Only Non-negotiable is a hard boundary.`}>
          <div>
            {(boundaries.rows ?? []).slice(0, 4).map((r) => (
              <BoundaryLevels
                key={r.key}
                rowLabel={r.label}
                options={labelled(boundaries)}
                value={bnd[r.key]}
                onChange={(v) => setBnd((s) => ({ ...s, [r.key]: v }))}
              />
            ))}
          </div>
        </Section>

        <Section title="Consideration panel" note="Tint, Plum border, triangle icon. Says a consideration exists, never what it is.">
          <ConsiderationPanel
            title="1 important consideration"
            footnote="What it is, described without revealing anyone's private answers, is in your personalised reports."
          >
            Something one of you marked as non-negotiable may not line up. It&apos;s kept separate from your results, so it
            can&apos;t be averaged away.
          </ConsiderationPanel>
        </Section>

        <Section title="Bands and confidence" note="Bands only, never a number. A two-band range when the result straddles a cut-point.">
          <ul className="flex flex-col gap-4">
            {BANDS.map((b, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
                <span className="font-semibold">{bandText(b)}</span>
                <ConfidenceMarker grade={(['High', 'Medium', 'Low', 'Low'] as const)[i]!} />
                <BandMeter value={b} className="col-span-2" delayMs={i * 80} />
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Connection status" note="Icon plus one plain sentence. Never the partner's progress.">
          <ul className="flex flex-col gap-2">
            {STATUSES.map((s) => (
              <li key={s}>
                <ConnectionStatus kind={s} partnerName="Jamie" />
              </li>
            ))}
          </ul>
        </Section>

        <Section title="ErosIQ ID · Invite dialog" note="The ID is a tap-to-copy handle. The dialog shares WhatsApp-first, copies the link, or shows a QR code.">
          <div className="flex flex-wrap items-center gap-3">
            <ErosIdChip erosId="ER-7K2QF" />
            <InviteDialog
              inviteUrl="https://erosiq.app/i/demo-not-a-real-code"
              trigger={
                <Button variant="secondary">
                  <Plus aria-hidden />
                  Open invite dialog
                </Button>
              }
            />
          </div>
        </Section>

        <Section title="Insight note · Skeleton">
          <InsightNote>Each connection is separate. Nobody you invite can see the others, or this list.</InsightNote>
          <div className="flex flex-col gap-3" role="status">
            <span className="sr-only">Loading example</span>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </Section>
      </div>
    </div>
  );
}

export function DesignSystem() {
  return (
    <>
      <AppHeader initial="A" erosId="ER-7K2QF" inviteUrl="https://erosiq.app/i/demo-not-a-real-code" />
      <main className="mx-auto flex max-w-[1400px] flex-col gap-8 px-4 pt-10 pb-28 sm:px-8 md:pb-16">
        <div className="flex flex-col gap-4">
          <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Development only</p>
          <h1 className="font-display text-h1 font-normal">ErosIQ design system</h1>
          <p className="max-w-[70ch] text-muted">
            Every token and component in both themes, side by side, built from Branding Specifics. The header above is
            the signed-in app shell. Use the switch to change the page theme; the panels below stay fixed.
          </p>
          <ThemeSwitch />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel mode="light" />
          <Panel mode="dark" />
        </div>
      </main>
    </>
  );
}
