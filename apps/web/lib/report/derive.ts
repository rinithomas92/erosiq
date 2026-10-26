// Pure choices the report makes from a payload: which band sentence, which scene state, which strengths and
// differences to show, which pattern loops fire. No rendering here, so the PDF and the screen share it.
import { t } from '@erosiq/content';
import type { CoupleArea, CouplePayload, FitState, PrivatePayload } from '@/server/loaders/couple-report';

export type AreaKey = CoupleArea['area'];
export type SceneState = 'IN_SYNC' | 'CLOSE' | 'DIFFERENT' | 'FAR' | 'NOT_ENOUGH';
export type LoopId = 'pursue_withdraw' | 'attachment' | 'support' | 'closeness';

const AREA_ORDER: AreaKey[] = ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI'];

export function facetName(f: string): string {
  try {
    return t(`FACET.${f}.NAME`);
  } catch {
    return 'A small piece of this area';
  }
}

export const areaName = (a: AreaKey | 'PN') => t(`AREA.${a}.NAME`);

/** Which BIG.BAND sentence goes with the overall score. */
export function bandKind(o: CouplePayload['overall']): 'STRONG' | 'MODERATE' | 'SOME' | 'RANGE' | 'BAND_ONLY' {
  if (!o.numeric) return 'BAND_ONLY';
  const b = o.band ?? '';
  if (b.includes(' to ')) return 'RANGE';
  if (b.startsWith('Strong')) return 'STRONG';
  if (b.startsWith('Moderate')) return 'MODERATE';
  return 'SOME';
}

/** The scene state for an area, from its band words (never from a made-up cut-point). */
export function areaState(a: CoupleArea): SceneState {
  const b = a.band;
  if (!b) return 'NOT_ENOUGH';
  if (b === 'Strong alignment') return 'IN_SYNC';
  if (b === 'Moderate to Strong alignment' || b === 'Moderate alignment') return 'CLOSE';
  if (b === 'Some to Moderate alignment') return 'DIFFERENT';
  return 'FAR';
}

export type PatternState = Exclude<FitState, 'STRENGTH' | 'TYPICAL' | 'LESS_DEVELOPED'>;
const isPattern = (s: FitState): s is PatternState => s === 'ALIGNED' || s === 'CLOSE' || s === 'DIFFERENT' || s === 'FAR';

export interface Highlight {
  area: AreaKey;
  facet: string;
  kind: 'shared' | 'bring';
  /** For `bring`: whose strength it is. */
  who?: 'A' | 'B';
  state: FitState;
}

/** Up to `max` places where the couple clicks, from different areas where possible. */
export function pickStrengths(p: CouplePayload, max = 3): Highlight[] {
  const all: Highlight[] = [];
  for (const a of p.areas) {
    for (const x of a.patterns) if (x.state === 'ALIGNED') all.push({ area: a.area, facet: x.facet, kind: 'shared', state: x.state });
    for (const who of ['A', 'B'] as const) for (const x of a.brings[who]) if (x.state === 'STRENGTH') all.push({ area: a.area, facet: x.facet, kind: 'bring', who, state: x.state });
  }
  return spread(all, max);
}

/** Up to `max` differences, framed as "good to know": the furthest apart first. */
export function pickDifferences(p: CouplePayload, max = 3): Highlight[] {
  const rank: Record<string, number> = { FAR: 0, DIFFERENT: 1, CLOSE: 2 };
  const all: Highlight[] = [];
  for (const a of p.areas) for (const x of a.patterns) if (isPattern(x.state) && x.state !== 'ALIGNED') all.push({ area: a.area, facet: x.facet, kind: 'shared', state: x.state });
  all.sort((m, n) => rank[m.state]! - rank[n.state]!);
  return spread(all, max);
}

function spread(all: Highlight[], max: number): Highlight[] {
  const out: Highlight[] = [];
  const seen = new Set<string>();
  for (const h of all) {
    if (out.length >= max) break;
    if (!seen.has(h.area)) {
      out.push(h);
      seen.add(h.area);
    }
  }
  for (const h of all) {
    if (out.length >= max) break;
    if (!out.includes(h)) out.push(h);
  }
  return out;
}

/** Shared pattern loops that fire: the facet is active and its fit state is not "in sync". */
export function sharedLoops(p: CouplePayload): { id: LoopId; area: AreaKey; state: PatternState }[] {
  const out: { id: LoopId; area: AreaKey; state: PatternState }[] = [];
  for (const a of p.areas) {
    for (const x of a.patterns) {
      if ((x.facet === 'pursue_withdraw' || x.facet === 'attachment') && isPattern(x.state) && x.state !== 'ALIGNED') out.push({ id: x.facet, area: a.area, state: x.state });
    }
  }
  return out;
}

/** Loops for a reader's own direction (support need vs style, closeness vs space), from their own facet table. */
export function privateLoops(p: PrivatePayload): { id: LoopId; state: PatternState }[] {
  const out: { id: LoopId; state: PatternState }[] = [];
  for (const f of p.facets) {
    if ((f.facet === 'support' || f.facet === 'closeness') && isPattern(f.state) && f.state !== 'ALIGNED') out.push({ id: f.facet, state: f.state });
  }
  return out;
}

/** The mutuality label and line for an area, named. */
export function mutualityCopy(a: CoupleArea, names: { A: string; B: string }): { label: string; line: string } | null {
  const m = a.mutuality;
  if (!m) return null;
  if (m === 'EVEN') return { label: t('MUTUAL.EVEN.LABEL'), line: t('MUTUAL.EVEN.LINE', { a: names.A, b: names.B }) };
  const x = m.startsWith('LEANS_A') ? names.A : names.B;
  const y = x === names.A ? names.B : names.A;
  const clear = m.endsWith('NOTABLY');
  return { label: t(clear ? 'MUTUAL.LEANS_CLEARLY.LABEL' : 'MUTUAL.LEANS.LABEL', { x }), line: t(clear ? 'MUTUAL.LEANS_CLEARLY.LINE' : 'MUTUAL.LEANS.LINE', { x, y }) };
}

export const areaSort = (a: AreaKey, b: AreaKey) => AREA_ORDER.indexOf(a) - AREA_ORDER.indexOf(b);
