// Couple report payloads (Prompt 1, Phase 1). Pure functions of `SessionScores`: no engine maths changes here.
//
//  buildCouplePayload  the "Together" part. A function of the session only, so it is byte-identical for
//                      both people. It carries no viewer argument on purpose.
//  buildPrivatePayload one person's "Just for you" part. Every person gets the same keys and shape; empty
//                      arrays and nulls stand in for "nothing here", so the tab never hints at a boundary or
//                      a safety answer.
//
// Privacy (Math v5 Layer 6.8 plus Prompt 1): the Together part never carries targets, importance ratings,
// priority weights, Partner Needs rows, custom questions, declarations, severities, selectivity percentiles,
// facet-level fulfilment detail, facet weights or points (a weight times a score gap can be solved for the
// weight), "less developed" tiers or safety copy. Stricter than Layer 6.8 on purpose.
import { publicScore, type PublicScore } from './disclosure';
import type { BalanceBand, FacetAttribution, FitState, Grade, IndexScore, Mutuality, PartnerNeedsRow, PersonScores, Quadrant, SessionScores, Waterfall } from './layer6';
import { COMPONENTS, type Component, type Dim } from './types';

export type Person = 'A' | 'B';
export type CoupleMutuality = 'EVEN' | 'LEANS_A' | 'LEANS_A_NOTABLY' | 'LEANS_B' | 'LEANS_B_NOTABLY';
export type Aggregate = 'MOST' | 'SOME' | 'FEW';
export type Tier = 'STRENGTH' | 'TYPICAL';

export interface DisplayParams {
  aggMinFacets: number;
  aggLevels: [number, number];
}

export interface CoupleArea {
  area: Dim;
  /** 1 = highest shared score. Ties broken by INT, PSY, AFF, CON, VAL, SPI. Never by anyone's priorities. */
  order: number;
  aToB: PublicScore | null;
  bToA: PublicScore | null;
  together: PublicScore | null;
  grade: Grade | null;
  mutuality: CoupleMutuality | null;
  /** A→B minus B→A, in index points. */
  gapPoints: number | null;
  /** Shared-operator facets with their fit state (same for both people). */
  patterns: { facet: string; state: FitState }[];
  /** "Most / some / few of what {name} looks for here is met", only with enough active facets, else null. */
  met: { A: Aggregate | null; B: Aggregate | null };
  /** What each person brings, STRENGTH and TYPICAL tiers only. */
  brings: { A: { facet: string; state: Tier }[]; B: { facet: string; state: Tier }[] };
  /** A consideration exists in this area (never what it is or whose). */
  consideration: boolean;
}

export interface CouplePayload {
  kind: 'couple';
  names: { A: string; B: string };
  versions: { scoring: string; norms: string; questionnaire: string };
  overall: PublicScore & { grade: Grade | null };
  aToB: PublicScore & { grade: Grade | null };
  bToA: PublicScore & { grade: Grade | null };
  balance: { band: BalanceBand; gapPoints: number; split: 'STANDARDS' | 'FIT' | 'BOTH' | null };
  areas: CoupleArea[];
  partnerNeeds: { aToB: PublicScore | null; bToA: PublicScore | null };
  signature: SessionScores['signature'];
  /** True when a non-negotiable limits the pair score. Says nothing about whose or which. */
  capped: boolean;
}

export interface PrivatePayload {
  kind: 'private';
  viewer: Person;
  versions: { scoring: string; norms: string; questionnaire: string };
  priorities: Record<Component, { quadrant: Quadrant | null; weight: number | null }>;
  partnerNeeds: { rows: PartnerNeedsRow[]; customMet: { met: number; total: number } };
  boundaries: { rows: PersonScores['constraints'] };
  selectivity: { percentile: number | null };
  /** Own direction, every active facet: fit state, points, leverage. */
  facets: Omit<FacetAttribution, 'se'>[];
  /** Points and leverage of the partner's level facets, summed per area (no tiers). */
  partnerBrings: { dimension: Component; points: number; leverage: number }[];
  waterfall: Waterfall;
  dimBase: PersonScores['dimBase'];
  /** Own level facets in the "less developed" tier (the partner never sees these). */
  lessDeveloped: { facet: string; dimension: Component }[];
  /** Copy keys of fixed, reviewed safety text. Non-empty only for the person who answered a safety item. */
  safety: { notices: string[] };
}

const FULFILMENT = new Set(['FUL-M', 'FUL-NS', 'FUL-T', 'FUL-C', 'CAT-NS', 'DISC-A']);
const TIE_ORDER: Dim[] = ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI'];
const other = (p: Person): Person => (p === 'A' ? 'B' : 'A');

const mutualityNames = (m: Mutuality | null): CoupleMutuality | null =>
  m === null ? null : m === 'MUTUAL' ? 'EVEN' : m === 'MINE' ? 'LEANS_A' : m === 'MINE_NOTABLY' ? 'LEANS_A_NOTABLY' : m === 'THEIRS' ? 'LEANS_B' : 'LEANS_B_NOTABLY';

function metLevel(facets: readonly FacetAttribution[], area: Dim, d: DisplayParams): Aggregate | null {
  const ful = facets.filter((f) => f.dimension === area && FULFILMENT.has(f.operator));
  if (ful.length < d.aggMinFacets) return null;
  const share = ful.filter((f) => f.s >= 0.6).length / ful.length;
  return share >= d.aggLevels[0] ? 'MOST' : share >= d.aggLevels[1] ? 'SOME' : 'FEW';
}

/** Order of the six areas: highest shared internal value first (it exists even when the number is hidden). */
export function areaOrder(s: SessionScores): Dim[] {
  const val = (d: Dim) => s.dimensions[d].shared?.unclipped ?? null;
  return [...TIE_ORDER].sort((x, y) => {
    const a = val(x);
    const b = val(y);
    if (a === null && b === null) return TIE_ORDER.indexOf(x) - TIE_ORDER.indexOf(y);
    if (a === null) return 1;
    if (b === null) return -1;
    return b - a || TIE_ORDER.indexOf(x) - TIE_ORDER.indexOf(y);
  });
}

export function buildCouplePayload(s: SessionScores, names: { A: string; B: string }, display: DisplayParams): CouplePayload {
  const pairCapped = Boolean(s.overall.capped);
  // The capped marker goes on both directions when the pair is limited, so it never shows who declared.
  const head = (h: IndexScore & { grade: Grade | null }) => ({ ...publicScore(h)!, capped: pairCapped, grade: h.grade });
  // Level facets of person P are measured in the other person's direction (the other person's view of P).
  const brings = (p: Person, area: Dim) =>
    s.perPerson[other(p)].facets
      .filter((f) => f.dimension === area && f.operator === 'LEV' && (f.state === 'STRENGTH' || f.state === 'TYPICAL'))
      .map((f) => ({ facet: f.facet, state: f.state as Tier }));
  const areas: CoupleArea[] = areaOrder(s).map((area, i) => {
    const d = s.dimensions[area];
    const pub = (x: typeof d.ab) => {
      const p = publicScore(x);
      return p ? { ...p, capped: false } : null;
    };
    const seen = new Set<string>();
    const patterns = [...s.perPerson.A.facets, ...s.perPerson.B.facets]
      .filter((f) => f.dimension === area && f.tag === 'shared' && !seen.has(f.facet) && seen.add(f.facet))
      .map((f) => ({ facet: f.facet, state: f.state }));
    return {
      area,
      order: i + 1,
      aToB: pub(d.ab),
      bToA: pub(d.ba),
      together: pub(d.shared),
      grade: d.grade,
      mutuality: mutualityNames(d.mutualityForA),
      gapPoints: d.gapPoints,
      patterns,
      met: { A: metLevel(s.perPerson.A.facets, area, display), B: metLevel(s.perPerson.B.facets, area, display) },
      brings: { A: brings('A', area), B: brings('B', area) },
      consideration: d.considerationMarker,
    };
  });
  const pn = s.dimensions.PN;
  const pnPub = (x: typeof pn.ab) => {
    const p = publicScore(x);
    return p ? { ...p, capped: false } : null;
  };
  return {
    kind: 'couple',
    names,
    versions: { scoring: s.scoringVersion, norms: s.normsVersion, questionnaire: s.questionnaireVersion },
    overall: head(s.overall),
    aToB: head(s.aToB),
    bToA: head(s.bToA),
    balance: { band: s.balance.band, gapPoints: s.balance.gapPoints, split: s.balance.split },
    areas,
    partnerNeeds: { aToB: pnPub(pn.ab), bToA: pnPub(pn.ba) },
    signature: s.signature,
    capped: pairCapped,
  };
}

/** `safety[p]` is true when person p answered a safety item (5.13 or 13.1) in a way that shows the notice. */
export function buildPrivatePayload(s: SessionScores, viewer: Person, safety: Record<Person, boolean>): PrivatePayload {
  const me = s.perPerson[viewer];
  const priorities = {} as PrivatePayload['priorities'];
  for (const k of COMPONENTS) priorities[k] = { quadrant: me.priorityMap[k] ?? null, weight: me.weights[k] ?? null };
  return {
    kind: 'private',
    viewer,
    versions: { scoring: s.scoringVersion, norms: s.normsVersion, questionnaire: s.questionnaireVersion },
    priorities,
    partnerNeeds: { rows: me.partnerNeedsRows, customMet: me.customMet },
    boundaries: { rows: me.constraints },
    selectivity: { percentile: me.selectivityPercentile },
    // Level (LEV) facets in your own direction describe the partner's traits, so their tiers stay out of the
    // table (only STRENGTH and TYPICAL reach anyone, through the Together part). Their points are kept as one
    // subtotal per area so the table still adds up to the area score.
    facets: me.facets.filter((f) => f.operator !== 'LEV').map(({ se: _se, ...f }) => f),
    partnerBrings: COMPONENTS.flatMap((k) => {
      const lev = me.facets.filter((f) => f.dimension === k && f.operator === 'LEV');
      return lev.length ? [{ dimension: k, points: lev.reduce((t, f) => t + f.points, 0), leverage: lev.reduce((t, f) => t + f.leverage, 0) }] : [];
    }),
    waterfall: me.waterfall,
    dimBase: me.dimBase,
    lessDeveloped: s.perPerson[other(viewer)].facets.filter((f) => f.operator === 'LEV' && f.state === 'LESS_DEVELOPED').map((f) => ({ facet: f.facet, dimension: f.dimension })),
    safety: { notices: safety[viewer] ? ['NOTICE.SAFETY'] : [] },
  };
}
