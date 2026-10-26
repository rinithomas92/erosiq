// Disclosure rules (Math v5 Layer 6.8), applied server-side before anything reaches a renderer. Each person's
// payload is written from their own perspective ("mine" = how well the partner fits what I'm looking for).
// It never carries the partner's targets, importance ratings, priority weights, Partner Needs rows, custom
// questions or declarations; the partner's fulfilment facets appear only as a per-area aggregate.
import { flipMutuality, type FacetAttribution, type FitState, type Grade, type IndexScore, type Mutuality, type PersonScores, type SessionScores } from './layer6';
import { COMPONENTS, DIMS, type Component, type Dim } from './types';

export type Viewer = 'A' | 'B';

export interface PublicScore {
  score: number;
  lo: number;
  hi: number;
  numeric: boolean;
  band: string | null;
  capped: boolean;
}

export interface AreaView {
  /** How well the partner fits what you're looking for here. */
  mine: PublicScore | null;
  /** How well you fit what the partner is looking for here. */
  theirs: PublicScore | null;
  together: PublicScore | null;
  band: string | null;
  grade: Grade | null;
  mutuality: Mutuality | null;
  gapPoints: number | null;
  considerationMarker: boolean;
  weakestLink: boolean;
}

export interface TheirSideView {
  /** Shared-operator facets: the same pattern appears in both reports. */
  shared: { facet: string; state: FitState }[];
  /** Aggregate over the partner's fulfilment facets, only with 3 or more of them. */
  aggregate: 'MOST' | 'SOME' | 'FEW' | null;
  /** The reader's own level facets ("what you bring"). */
  youBring: { facet: string; state: FitState }[];
}

export interface ReportPayload {
  viewer: Viewer;
  versions: { scoring: string; norms: string; questionnaire: string };
  overall: PublicScore & { grade: Grade | null };
  mine: PublicScore & { grade: Grade | null };
  theirs: PublicScore & { grade: Grade | null };
  balance: { band: SessionScores['balance']['band']; gapPoints: number; split: SessionScores['balance']['split'] };
  areas: Record<Component, AreaView>;
  priorityMap: PersonScores['priorityMap'];
  /** Own priority weights, for ordering and the priority map. */
  weights: PersonScores['weights'];
  waterfall: PersonScores['waterfall'];
  /** Own direction's facets, without their audit SE. */
  facets: Omit<FacetAttribution, 'se'>[];
  dimBase: PersonScores['dimBase'];
  partnerNeedsRows: PersonScores['partnerNeedsRows'];
  customMet: PersonScores['customMet'];
  selectivityPercentile: number | null;
  constraints: PersonScores['constraints'];
  qualityGrade: PersonScores['qualityGrade'];
  coverage: number;
  theirSide: Partial<Record<Dim, TheirSideView>>;
  /** Areas where the partner has a consideration: the area only, never what it is. */
  partnerConsiderationDims: string[];
  signature: SessionScores['signature'];
  capped: boolean;
}

/** What the free Compatibility Map may read (v5: overall, the consideration flag and the signature anchors). */
export interface FreeResult {
  overall: PublicScore & { grade: Grade | null };
  hasConsideration: boolean;
  considerationDims: string[];
  anchors: Dim[];
  normsVersion: string;
}

const FULFILMENT = new Set(['FUL-M', 'FUL-NS', 'FUL-T', 'FUL-C', 'CAT-NS', 'DISC-A']);

export function publicScore(s: IndexScore | null): PublicScore | null {
  if (!s) return null;
  return { score: s.score, lo: s.lo, hi: s.hi, numeric: s.numeric, band: s.band, capped: Boolean(s.capped) };
}

export function freeResult(s: SessionScores): FreeResult {
  return {
    overall: { ...publicScore(s.overall)!, grade: s.overall.grade },
    hasConsideration: s.pairConstraintState !== 'CLEAR',
    considerationDims: s.considerationDims,
    anchors: s.signature.anchors,
    normsVersion: s.normsVersion,
  };
}

function theirSide(partner: PersonScores, minFacets: number, levels: [number, number]): Partial<Record<Dim, TheirSideView>> {
  const out: Partial<Record<Dim, TheirSideView>> = {};
  for (const d of DIMS) {
    const fs = partner.facets.filter((f) => f.dimension === d);
    if (!fs.length) continue;
    const ful = fs.filter((f) => FULFILMENT.has(f.operator));
    let aggregate: TheirSideView['aggregate'] = null;
    if (ful.length >= minFacets) {
      const share = ful.filter((f) => f.s >= 0.6).length / ful.length;
      aggregate = share >= levels[0] ? 'MOST' : share >= levels[1] ? 'SOME' : 'FEW';
    }
    out[d] = {
      shared: fs.filter((f) => f.tag === 'shared').map((f) => ({ facet: f.facet, state: f.state })),
      aggregate,
      youBring: fs.filter((f) => f.operator === 'LEV').map((f) => ({ facet: f.facet, state: f.state })),
    };
  }
  return out;
}

/** Builds one person's report payload. `display` carries the disclosure parameters from the norms file. */
export function reportPayload(s: SessionScores, viewer: Viewer, display: { aggMinFacets: number; aggLevels: [number, number] }): ReportPayload {
  const me = s.perPerson[viewer];
  const partner = s.perPerson[viewer === 'A' ? 'B' : 'A'];
  const flip = viewer === 'B';
  const [mineH, theirsH] = flip ? [s.bToA, s.aToB] : [s.aToB, s.bToA];
  const areas = {} as Record<Component, AreaView>;
  for (const k of COMPONENTS) {
    const d = s.dimensions[k];
    areas[k] = {
      mine: publicScore(flip ? d.ba : d.ab),
      theirs: publicScore(flip ? d.ab : d.ba),
      together: publicScore(d.shared),
      band: d.band,
      grade: d.grade,
      mutuality: flip ? flipMutuality(d.mutualityForA) : d.mutualityForA,
      gapPoints: d.gapPoints === null ? null : flip ? -d.gapPoints : d.gapPoints,
      considerationMarker: d.considerationMarker,
      weakestLink: d.weakestLink,
    };
  }
  return {
    viewer,
    versions: { scoring: s.scoringVersion, norms: s.normsVersion, questionnaire: s.questionnaireVersion },
    overall: { ...publicScore(s.overall)!, grade: s.overall.grade },
    mine: { ...publicScore(mineH)!, grade: mineH.grade },
    theirs: { ...publicScore(theirsH)!, grade: theirsH.grade },
    balance: { band: s.balance.band, gapPoints: flip ? -s.balance.gapPoints : s.balance.gapPoints, split: s.balance.split },
    areas,
    priorityMap: me.priorityMap,
    weights: me.weights,
    waterfall: me.waterfall,
    facets: me.facets.map(({ se: _se, ...f }) => f),
    dimBase: me.dimBase,
    partnerNeedsRows: me.partnerNeedsRows,
    customMet: me.customMet,
    selectivityPercentile: me.selectivityPercentile,
    constraints: me.constraints,
    qualityGrade: me.qualityGrade,
    coverage: me.coverage,
    theirSide: theirSide(partner, display.aggMinFacets, display.aggLevels),
    partnerConsiderationDims: [...new Set(partner.constraints.filter((c) => c.state !== 'CLEAR').map((c) => c.dimension))],
    signature: s.signature,
    capped: Boolean(s.overall.capped),
  };
}
