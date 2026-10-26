import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronDown, Shield, TriangleAlert } from 'lucide-react';
import { DIMENSIONS, facetDisplayName, fillCopy, REPORT_V5 } from '@erosiq/content';
import type { AreaView, FacetAttribution, PublicScore, ReportPayload } from '@/server/loaders/report';
import { cn } from '@/lib/utils';
import type { ReportV5View } from '@/server/loaders/report';
import { Eyebrow, FitDots, Pill, rangeText, ScoreGauge, ScoreValue, signed } from './score-parts';

// Step 3 · Detailed report (ErosIQ_Detailed_Report_Template_v1 §2–3). Everything comes from the reader's
// server-filtered payload (Math v5 Layer 6.8) and the fixed copy library. Headline first; each deeper layer
// sits one click away in a disclosure. Fully theme-aware: role tokens only.

type Facet = Omit<FacetAttribution, 'se'>;
type Area = ReportPayload['areas'][keyof ReportPayload['areas']];
const C = REPORT_V5;
const DIM_KEYS = DIMENSIONS.map((d) => d.key);
const NAME: Record<string, string> = { ...Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.name])), PN: 'The qualities you’re looking for' };
const SHORT: Record<string, string> = { INT: 'Intellectual', PSY: 'Psychological', AFF: 'Intimacy', CON: 'Conflict', VAL: 'Values', SPI: 'Spiritual', PN: 'Your must-haves' };
const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const SHARED_OPS = new Set(['PAT', 'SIM-W', 'SIM-P', 'SIM-O', 'JAC', 'CAT-S']);

function facetMeaning(f: Facet, them: string): string {
  const st = C.state;
  const text =
    f.operator === 'LEV'
      ? st.LEV_THEM[f.state as keyof typeof st.LEV_THEM]
      : f.operator === 'PAT'
        ? st.PATTERN[f.state as keyof typeof st.PATTERN]
        : SHARED_OPS.has(f.operator)
          ? st.SHARED[f.state as keyof typeof st.SHARED]
          : st.AB[f.state as keyof typeof st.AB];
  return `${f.tentative ? `${C.tentative} ` : ''}${fillCopy(text ?? '', { them })}`;
}

const stateLabel = (s: string) => C.stateLabel[s as keyof typeof C.stateLabel] ?? s;
const mutualityLabel = (m: AreaView['mutuality'], them: string) => (m ? fillCopy(C.mutuality[m], { them }) : '—');

function Section({ id, title, kicker, children }: { id: string; title: string; kicker?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex scroll-mt-24 flex-col gap-5 border-t border-line pt-10">
      <div className="flex flex-col gap-1.5">
        {kicker && <Eyebrow>{kicker}</Eyebrow>}
        <h2 id={`${id}-h`} className="font-display text-h2 font-normal">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function More({ summary, children, defaultOpen }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-panel border border-line bg-surface">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{summary}</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-4 border-t border-line px-4 py-4">{children}</div>
    </details>
  );
}

function ScoreCard({ title, s, extra }: { title: string; s: (PublicScore & { grade: string | null }) | null; extra?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 basis-[240px] flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:p-6">
      <p className="text-label font-semibold text-muted">{title}</p>
      <ScoreValue s={s} size="lg" />
      {s?.numeric && <ScoreGauge s={s} className="mb-2" />}
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-small text-muted">
        {rangeText(s) && <span className="tabular">{rangeText(s)}</span>}
        <span>Confidence: {s?.grade ?? 'Low'}</span>
      </p>
      {s?.capped && <p className="text-small font-semibold">Limited by a non-negotiable</p>}
      {extra}
    </div>
  );
}

/** Compact value for tables: number, band, or "not enough answers". */
function Cell({ s }: { s: PublicScore | null }) {
  if (!s) return <span className="text-label text-muted">Not enough answers</span>;
  if (!s.numeric) return <span className="text-label font-semibold">{s.band ?? 'Band only'}</span>;
  return <span className="font-display text-[26px] leading-none tabular">{s.score}</span>;
}

/** Two mini bars: how they fit you, how you fit them. Numbers or bands repeat in text. */
function PairBars({ a, me, them }: { a: Area; me: string; them: string }) {
  const rows = [
    { label: `${them} fits you`, s: a.mine },
    { label: `You fit ${them}`, s: a.theirs },
  ];
  void me;
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3">
          <span className="truncate text-small text-muted">{r.label}</span>
          <span aria-hidden className="relative h-2 rounded-full bg-tint">
            {r.s?.numeric && <span className="absolute inset-y-0 left-0 rounded-full bg-mark" style={{ width: `${r.s.score}%` }} />}
            <span className="absolute -top-1 h-4 w-px bg-ctl" style={{ left: '50%' }} />
          </span>
          <span className="min-w-[4.5rem] text-right">
            <Cell s={r.s} />
          </span>
        </div>
      ))}
    </div>
  );
}

function PriorityMap({ p, them }: { p: ReportPayload; them: string }) {
  void them;
  const keys = Object.keys(p.priorityMap) as (keyof ReportPayload['areas'])[];
  const W = (k: string) => p.weights[k as keyof typeof p.weights] ?? 1 / 7;
  const ws = keys.map(W);
  const wMin = Math.min(0.08, ...ws);
  const wMax = Math.max(0.22, ...ws);
  const x = (w: number) => 40 + ((w - wMin) / (wMax - wMin)) * 260;
  const y = (s: number) => 210 - (Math.max(1, Math.min(99, s)) / 100) * 190;
  return (
    <figure className="flex flex-col gap-3">
      <svg viewBox="0 0 330 240" role="img" aria-label="Priority map: your priorities across, how well each area fits you up the side" className="w-full max-w-[560px] text-fg">
        <rect x="40" y="20" width="260" height="190" rx="10" className="fill-tint" />
        <line x1={x(1 / 7)} x2={x(1 / 7)} y1="20" y2="210" className="stroke-ctl" strokeDasharray="4 4" />
        <line x1="40" x2="300" y1={y(50)} y2={y(50)} className="stroke-ctl" strokeDasharray="4 4" />
        <text x="44" y="16" className="fill-muted" fontSize="11">Fits you better ↑</text>
        <text x="300" y="228" textAnchor="end" className="fill-muted" fontSize="11">Matters more to you →</text>
        <text x="36" y={y(50) + 4} textAnchor="end" className="fill-muted" fontSize="11">50</text>
        {keys.map((k) => {
          const s = p.areas[k].mine;
          if (!s) return null;
          const cx = x(W(k));
          const cy = y(s.score);
          return (
            <g key={k}>
              <circle cx={cx} cy={cy} r="7" className={s.numeric ? 'fill-mark' : 'fill-surface stroke-mark'} strokeWidth="2.5" />
              <text x={cx + 10} y={cy + 4} className="fill-fg" fontSize="12" fontWeight="600">
                {SHORT[k]}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-small text-muted">Hollow dots are areas shown as a band, placed by band only. Only your own priorities are used.</figcaption>
    </figure>
  );
}

type WfKind = 'base' | 'up' | 'down' | 'total';
function WaterfallRow({ name, from, to, kind, value, lo, hi }: { name: string; from: number; to: number; kind: WfKind; value: string; lo: number; hi: number }) {
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="grid grid-cols-[minmax(0,10rem)_1fr_4.5rem] items-center gap-3 py-1.5">
      <span className={cn('truncate text-label', (kind === 'base' || kind === 'total') && 'font-semibold')}>{name}</span>
      <span aria-hidden className="relative h-5">
        <span className="absolute inset-y-2 right-0 left-0 rounded-full bg-tint" />
        <span
          className={cn('absolute inset-y-0.5 rounded-[6px]', kind === 'down' ? 'border-2 border-mark bg-surface' : kind === 'up' ? 'bg-mark' : 'bg-ctl')}
          style={{ left: `${pct(Math.min(from, to))}%`, width: `${Math.max(0.8, Math.abs(pct(to) - pct(from)))}%` }}
        />
      </span>
      <span className="text-right text-label font-semibold tabular">{value}</span>
    </div>
  );
}

function Waterfall({ wf, label }: { wf: ReportPayload['waterfall']; label: string }) {
  const rows = wf.steps.map((s, i) => {
    const from = wf.base + wf.steps.slice(0, i).reduce((t, x) => t + x.points, 0);
    return { name: NAME[s.component] ?? s.component, from, to: from + s.points, pts: s.points };
  });
  const all = [wf.base, wf.total, ...rows.flatMap((r) => [r.from, r.to])];
  const lo = Math.max(0, Math.floor(Math.min(...all) / 10) * 10 - 5);
  const hi = Math.min(100, Math.ceil(Math.max(...all) / 10) * 10 + 5);
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="pb-2 text-label text-muted">{label}</figcaption>
      <WaterfallRow name="Typical starting point" from={lo} to={wf.base} kind="base" value={wf.base.toFixed(1)} lo={lo} hi={hi} />
      {rows.map((r) => (
        <WaterfallRow key={r.name} name={r.name} from={r.from} to={r.to} kind={r.pts >= 0 ? 'up' : 'down'} value={signed(r.pts)} lo={lo} hi={hi} />
      ))}
      <WaterfallRow name="Your score" from={lo} to={wf.total} kind="total" value={wf.total.toFixed(1)} lo={lo} hi={hi} />
      <p className="pt-1 text-small text-muted">Solid bars push your score up; outlined bars pull it down. The scale runs from {lo} to {hi}.</p>
    </figure>
  );
}

function FacetRow({ f, them, showLeverage }: { f: Facet; them: string; showLeverage?: boolean }) {
  return (
    <li className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{facetDisplayName(f.facet)}</span>
        <span className="text-label font-semibold tabular">{signed(f.points)} points</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FitDots state={f.state} label={stateLabel(f.state)} />
        <Pill>{f.tag === 'shared' ? 'Shared' : 'Your side'}</Pill>
        <span className="text-small text-muted">{NAME[f.dimension]}</span>
      </div>
      <p className="text-label text-muted">{facetMeaning(f, them)}</p>
      {showLeverage && f.leverage > 0.05 && <p className="text-small text-muted">Most room here: up to {f.leverage.toFixed(1)} points if fully aligned.</p>}
    </li>
  );
}

function pickLists(facets: Facet[]) {
  const posOk = new Set(['ALIGNED', 'CLOSE', 'STRENGTH', 'TYPICAL']);
  const negOk = new Set(['DIFFERENT', 'FAR', 'LESS_DEVELOPED']);
  const choose = (xs: Facet[]) => {
    const out: Facet[] = [];
    for (const f of xs) if (out.length < 3 && !out.some((o) => o.dimension === f.dimension)) out.push(f);
    for (const f of xs) if (out.length < 3 && !out.includes(f)) out.push(f);
    return out;
  };
  const align = choose(facets.filter((f) => f.points > 0 && posOk.has(f.state)).sort((a, b) => b.points - a.points));
  const worth = choose(
    facets.filter((f) => f.points < 0 && negOk.has(f.state) && !align.includes(f)).sort((a, b) => a.points - b.points || b.leverage - a.leverage),
  );
  return { align, worth };
}

export function ReportV5({ r }: { r: ReportV5View }) {
  const p = r.payload;
  const { me, them } = r;
  const comps = (Object.keys(p.areas) as (keyof ReportPayload['areas'])[]).filter((k) => k !== 'PN');
  const byPriority = [...comps].sort((a, b) => (p.weights[b] ?? 0) - (p.weights[a] ?? 0));
  const rank = (k: string) => {
    const order = (Object.keys(p.weights) as string[]).sort((a, b) => (p.weights[b as keyof typeof p.weights] ?? 0) - (p.weights[a as keyof typeof p.weights] ?? 0));
    const i = order.indexOf(k);
    return i < 0 ? null : i + 1;
  };
  const { align, worth } = pickLists(p.facets);
  const quadrants = (['HIGH_HIGH', 'HIGH_LOW', 'LOW_HIGH', 'LOW_LOW'] as const).map((q) => ({
    q,
    areas: (Object.entries(p.priorityMap) as [string, string][]).filter(([, v]) => v === q).map(([k]) => NAME[k] ?? k),
  }));
  const balanceKey = p.balance.band === 'BALANCED' ? 'BALANCED' : `${p.balance.band}.${p.balance.gapPoints < 0 ? 'MINE_LESS' : 'MINE_MORE'}`;
  const pnMet = p.partnerNeedsRows.filter((x) => x.state === 'MET').length;
  const anchors = p.signature.anchors.map((a) => C.anchorPhrase[a as keyof typeof C.anchorPhrase]);
  const toc = [
    ['glance', 'At a glance'],
    ['read', 'How to read your scores'],
    ['areas', 'Six areas, both ways'],
    ['priorities', 'What matters most to you'],
    ['align', 'Where you align'],
    ['worth', 'Worth understanding'],
    ['deep', 'Area by area'],
    ['musts', 'Your must-haves'],
    ['bounds', 'Your boundaries'],
    ['balance', 'The balance between you'],
    ['points', 'Every point explained'],
    ['method', 'Confidence and method'],
  ] as const;

  return (
    <div className="flex flex-wrap items-start gap-12">
      <nav aria-label="Report contents" className="sticky top-24 hidden max-w-[240px] flex-[1_1_200px] flex-col gap-0.5 lg:flex">
        <p className="px-3 pb-2 text-small font-bold tracking-[0.08em] text-muted uppercase">Contents</p>
        {toc.map(([id, t]) => (
          <a key={id} href={`#${id}`} className="rounded-control px-3 py-2 text-label text-muted hover:bg-tint hover:text-fg">
            {t}
          </a>
        ))}
      </nav>

      <article className="flex min-w-0 flex-[999_1_620px] flex-col gap-10">
        <header className="flex flex-col gap-3">
          <Eyebrow>
            {me} &amp; {them} · Detailed report · {r.date}
          </Eyebrow>
          <h1 className="font-display text-display font-normal">Written for {me}</h1>
          <p className="flex gap-2 text-label text-muted">
            <Shield aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.9} />
            {them} has their own report from their side. Neither shows the other’s answers, priorities or limits.
          </p>
        </header>

        {/* Page 1 */}
        <section id="glance" aria-labelledby="glance-h" className="flex scroll-mt-24 flex-col gap-5">
          <h2 id="glance-h" className="font-display text-h2 font-normal">
            Your results at a glance
          </h2>
          <div className="flex flex-wrap gap-4">
            <ScoreCard title="Compatibility Index" s={p.overall} extra={<p className="text-label font-semibold">{p.overall.band}</p>} />
            <ScoreCard title={`How well ${them} fits what you’re looking for`} s={p.mine} />
            <ScoreCard title={`How well you fit what ${them} is looking for`} s={p.theirs} />
          </div>
          {p.mine.numeric && p.theirs.numeric && (
            <p className="text-label text-muted">
              The Compatibility Index is the average of the two: ({p.mine.score} + {p.theirs.score}) / 2 ≈ {p.overall.score}.
            </p>
          )}
          <div className="flex flex-col gap-2 rounded-panel bg-tint p-5">
            <p>
              <b>Balance: </b>
              {fillCopy(C.balance[balanceKey as keyof typeof C.balance] as string, { them })}
              {p.balance.band !== 'BALANCED' && <span className="tabular"> ({Math.abs(p.balance.gapPoints)} points apart.)</span>}
            </p>
            <p>{anchors.length >= 2 ? fillCopy(C.map.signature, { a: anchors[0]!, b: anchors[1]! }) : C.map.signatureGeneric}</p>
          </div>
          {p.capped && (
            <p className="flex gap-2 rounded-panel border-2 border-mark bg-tint p-4 font-semibold">
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              {C.map.capped}
            </p>
          )}
        </section>

        {/* Page 2 */}
        <Section id="read" title="How to read your scores">
          <More summary="50 is a typical pair. What the numbers mean">
            <ul className="flex list-disc flex-col gap-2 pl-5 text-label">
              <li>{C.notes.what50}</li>
              <li>{C.notes.range}</li>
              <li>{C.notes.confidence}</li>
              <li>{C.notes.precisionGate}</li>
              <li>{C.notes.notPrediction}</li>
            </ul>
          </More>
        </Section>

        {/* Page 3 */}
        <Section id="areas" title="Six areas, both ways">
          <ul className="flex flex-col gap-3">
            {[...byPriority, 'PN' as const].map((k) => {
              const a = p.areas[k];
              return (
                <li key={k} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-title font-medium">
                      {NAME[k]}
                      {rank(k) && <span className="ml-2 text-label font-normal text-muted">your #{rank(k)} priority</span>}
                    </h3>
                    {k !== 'PN' && (
                      <span className="flex items-baseline gap-2 text-label">
                        <span className="text-muted">Together</span>
                        <Cell s={a.together} />
                      </span>
                    )}
                  </div>
                  <PairBars a={a} me={me} them={them} />
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-small text-muted">
                    <span>{mutualityLabel(a.mutuality, them)}</span>
                    {a.gapPoints !== null && a.mutuality !== 'MUTUAL' && <span className="tabular">{Math.abs(a.gapPoints)} points apart</span>}
                    {a.grade && <span>Confidence: {a.grade}</span>}
                    {a.considerationMarker && <span className="font-semibold text-fg">Consideration flagged</span>}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="text-small text-muted">{C.notes.priorityWeighting}</p>
        </Section>

        {/* Page 4 */}
        <Section id="priorities" title="What matters most to you">
          <PriorityMap p={p} them={them} />
          <ul className="grid gap-3 sm:grid-cols-2">
            {quadrants.map(({ q, areas }) => (
              <li key={q} className="rounded-panel border border-line bg-surface p-4">
                <p className="font-semibold">{C.priority[q]}</p>
                <p className="text-label text-muted">{areas.length ? list(areas) : 'None'}</p>
              </li>
            ))}
          </ul>
        </Section>

        {/* Pages 5–6 */}
        <Section id="align" title="Where you align">
          {align.length ? (
            <ol className="flex flex-col gap-3">
              {align.map((f) => (
                <FacetRow key={f.facet} f={f} them={them} />
              ))}
            </ol>
          ) : (
            <p className="text-muted">No single answer stands out as a strength yet; the area scores above carry the picture.</p>
          )}
        </Section>
        <Section id="worth" title="Areas worth understanding">
          {worth.length ? (
            <ol className="flex flex-col gap-3">
              {worth.map((f) => (
                <FacetRow key={f.facet} f={f} them={them} showLeverage />
              ))}
            </ol>
          ) : (
            <p className="text-muted">Nothing stands out as a clear difference.</p>
          )}
          <p className="text-small text-muted">These describe differences, not faults. Neither of you is expected to change.</p>
        </Section>

        {/* Pages 7–12 */}
        <Section id="deep" title="Area by area" kicker="In your priority order">
          <div className="flex flex-col gap-3">
            {byPriority.map((k) => {
              const a = p.areas[k];
              const fs = p.facets.filter((f) => f.dimension === k);
              const lev = fs.filter((f) => f.operator === 'LEV');
              const side = p.theirSide[k as keyof typeof p.theirSide];
              const base = p.dimBase[k];
              return (
                <More
                  key={k}
                  summary={
                    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span>{NAME[k]}</span>
                      <span className="text-label font-normal text-muted">
                        {a.together?.numeric ? `Together ${a.together.score}` : (a.band ?? 'Not enough answers')}
                      </span>
                    </span>
                  }
                >
                  <p className="text-label text-muted">
                    {C.dimScope[k as keyof typeof C.dimScope]} {(k === 'PSY' || k === 'CON') && C.levelDominated}
                  </p>
                  {a.considerationMarker && (
                    <p className="flex gap-2 text-label font-semibold">
                      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />A consideration was flagged in this area.
                    </p>
                  )}
                  <div className="flex flex-col gap-1">
                    <h4 className="font-semibold">Your side: how {them} fits what you’re looking for</h4>
                    <p className="text-label text-muted">
                      {a.mine?.numeric ? `${a.mine.score} (likely ${a.mine.lo}–${a.mine.hi}).` : a.mine ? `${a.mine.band ?? ''}: ${C.notes.precisionGate}` : C.notes.notEnough}{' '}
                      {base !== undefined && fs.length > 0 && `A typical partner would start at ${base.toFixed(1)}; each line below adds or takes away points.`}
                    </p>
                  </div>
                  {fs.length > 0 && (
                    <ul className="flex flex-col gap-2">
                      {fs.map((f) => (
                        <FacetRow key={f.facet} f={f} them={them} />
                      ))}
                    </ul>
                  )}
                  {lev.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <h4 className="font-semibold">What {them} brings</h4>
                      <ul className="flex flex-col gap-1 text-label">
                        {lev.map((f) => (
                          <li key={f.facet}>
                            <b>{facetDisplayName(f.facet)}:</b> {fillCopy(C.state.LEV_THEM[f.state as keyof typeof C.state.LEV_THEM] ?? '', { them })}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="flex flex-col gap-1">
                    <h4 className="font-semibold">Their side: how you fit what {them} is looking for</h4>
                    <p className="text-label text-muted">{a.theirs?.numeric ? `${a.theirs.score} (likely ${a.theirs.lo}–${a.theirs.hi}).` : a.theirs ? `${a.theirs.band ?? ''}: ${C.notes.precisionGate}` : C.notes.notEnough}</p>
                    {side?.aggregate && <p className="text-label">{fillCopy(C.aggregate[side.aggregate], { them })}</p>}
                    {side && side.shared.length > 0 && (
                      <p className="text-label">
                        <b>Shared patterns: </b>
                        {side.shared.map((x) => `${facetDisplayName(x.facet)} (${stateLabel(x.state).toLowerCase()})`).join(', ')}
                      </p>
                    )}
                    {side && side.youBring.length > 0 && (
                      <p className="text-label">
                        <b>What you bring: </b>
                        {side.youBring.map((x) => `${facetDisplayName(x.facet).toLowerCase()}, ${stateLabel(x.state).toLowerCase()}`).join('; ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="font-semibold">Where it’s mutual</h4>
                    <p className="text-label">{a.mutuality ? fillCopy(C.mutualityLine[a.mutuality], { them }) : C.notes.notEnough}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="font-semibold">How sure we are</h4>
                    <p className="text-label text-muted">
                      Confidence {a.grade ?? 'Low'}.{' '}
                      {(a.mine && !a.mine.numeric) || (a.theirs && !a.theirs.numeric) ? C.notes.precisionGate : ''}
                      {fs.some((f) => f.tentative) && ` Early reads: ${fs.filter((f) => f.tentative).map((f) => facetDisplayName(f.facet)).join(', ')}.`}
                    </p>
                    {a.weakestLink && <p className="text-label">{C.notes.weakestLink}</p>}
                  </div>
                </More>
              );
            })}
          </div>
        </Section>

        {/* Page 13 */}
        <Section id="musts" title="Your must-haves">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-card border border-line bg-surface p-5">
            <p className="text-lead">
              {them} meets <b className="tabular">{pnMet}</b> of your <b className="tabular">{p.partnerNeedsRows.length}</b> qualities.
            </p>
            <span className="flex items-baseline gap-2 text-label">
              <span className="text-muted">Score</span>
              <Cell s={p.areas.PN.mine} />
            </span>
          </div>
          {p.partnerNeedsRows.length > 0 && (
            <More summary="See every quality you asked for" defaultOpen>
              <ul className="flex flex-col divide-y divide-line">
                {p.partnerNeedsRows.map((row) => (
                  <li key={row.row} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span className="min-w-0 flex-1 basis-[14rem]">{r.rowLabels.pn[String(row.row)] ?? `Quality ${row.row}`}</span>
                    <span className="text-small text-muted">{C.importance[String(row.importance) as keyof typeof C.importance] ?? ''}</span>
                    <Pill tone={row.state === 'MET' ? 'strong' : 'plain'}>{C.pnState[row.state]}</Pill>
                  </li>
                ))}
              </ul>
            </More>
          )}
          {p.customMet.total > 0 && <p className="text-label">{fillCopy(C.notes.custom, p.customMet)}</p>}
          <p className="text-label text-muted">
            How well you fit the qualities {them} is looking for:{' '}
            <b className="text-fg">{p.areas.PN.theirs?.numeric ? `${p.areas.PN.theirs.score} (likely ${p.areas.PN.theirs.lo}–${p.areas.PN.theirs.hi})` : (p.areas.PN.theirs?.band ?? 'not enough answers')}</b>.
          </p>
        </Section>

        {/* Page 14 */}
        <Section id="bounds" title="Your boundaries">
          {p.constraints.length ? (
            <ul className="flex flex-col gap-2">
              {p.constraints.map((c, i) => (
                <li key={`${c.row}-${i}`} className={cn('flex flex-col gap-1 rounded-panel border p-4', c.state === 'HARD' ? 'border-2 border-mark bg-tint' : 'border-line bg-surface')}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{c.row === 'custom' ? 'One of your own questions' : (r.rowLabels.boundary[c.row] ?? c.row)}</span>
                    <Pill>{C.severity[c.severity as keyof typeof C.severity]}</Pill>
                  </div>
                  <p className="text-label text-muted">{fillCopy(C.constraintState[c.state], { them })}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">You didn’t mark anything as a preference, must-have or limit.</p>
          )}
          {p.partnerConsiderationDims.length > 0 && (
            <p className="flex gap-2 text-label">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {fillCopy(C.constraintPartnerFlag, { them, areas: list(p.partnerConsiderationDims.map((d) => NAME[d] ?? d)) })}
            </p>
          )}
        </Section>

        {/* Page 15 */}
        <Section id="balance" title="The balance between you">
          <p>
            {fillCopy(C.balance[balanceKey as keyof typeof C.balance] as string, { them })} The two directions are{' '}
            <b className="tabular">{Math.abs(p.balance.gapPoints)}</b> points apart.
          </p>
          <p className="text-label text-muted">{p.balance.split ? C.balance.split[p.balance.split] : C.balance.noSelectivity}</p>
          {p.selectivityPercentile !== null && (
            <p className="text-label">Your stated preferences are more specific than about {p.selectivityPercentile}% of ErosIQ users’.</p>
          )}
        </Section>

        {/* Page 16 */}
        <Section id="points" title="Every point explained">
          <p className="text-label text-muted">{C.notes.waterfall}</p>
          <Waterfall wf={p.waterfall} label={`How ${them} fits what you’re looking for: from a typical starting point to ${p.mine.score}`} />
          <More summary={`All ${p.facets.length} answers behind your score`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-label">
                <thead className="text-small text-muted">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">What</th>
                    <th className="py-2 pr-3 font-semibold">Area</th>
                    <th className="py-2 pr-3 font-semibold">Fit</th>
                    <th className="py-2 pr-3 text-right font-semibold">Share</th>
                    <th className="py-2 pr-3 text-right font-semibold">Points</th>
                    <th className="py-2 text-right font-semibold">Room</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {p.facets.map((f) => (
                    <tr key={`${f.dimension}-${f.facet}`}>
                      <td className="py-2 pr-3">{facetDisplayName(f.facet)}</td>
                      <td className="py-2 pr-3 text-muted">{SHORT[f.dimension]}</td>
                      <td className="py-2 pr-3">{stateLabel(f.state)}</td>
                      <td className="py-2 pr-3 text-right tabular">{Math.round(f.omega * 100)}%</td>
                      <td className="py-2 pr-3 text-right font-semibold tabular">{signed(f.points)}</td>
                      <td className="py-2 text-right tabular">{f.leverage.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-small text-muted">Share is how much each answer counts within its area. Room is the most it could add if fully aligned.</p>
          </More>
        </Section>

        {/* Page 17 */}
        <Section id="method" title="Confidence, coverage and method">
          <ul className="grid gap-2 sm:grid-cols-2">
            {DIM_KEYS.map((k) => (
              <li key={k} className="flex items-center justify-between rounded-panel border border-line bg-surface px-4 py-3 text-label">
                <span>{NAME[k]}</span>
                <b>{p.areas[k].grade ?? 'Not scored'}</b>
              </li>
            ))}
          </ul>
          <p className="text-label">Based on {Math.round(p.coverage * 100)}% of the answers this report could use.</p>
          {p.qualityGrade !== 'Good' && <p className="text-label">{C.notes.caution}</p>}
          <More summary="What these scores are not">
            <p className="text-label">{C.notes.notPrediction}</p>
            <p className="text-label">{C.notes.what50}</p>
          </More>
          <p className="text-small text-muted">
            Questionnaire {p.versions.questionnaire} · scoring {p.versions.scoring} · norms {p.versions.norms} · report {C.version}
          </p>
        </Section>

        <p>
          <Link href={`/c/${r.sessionId}`} className="font-semibold underline">
            ← Back to your results
          </Link>
        </p>
      </article>
    </div>
  );
}
