// Scoring configs (v4.x.y.json) validated at build time (technical architecture - mvp.md,
// "Configuration and versions": "A Zod schema validates it at build time").
import { z } from 'zod';
import v400 from '../scoring/v4.0.0.json' with { type: 'json' };
import v401 from '../scoring/v4.0.1.json' with { type: 'json' };
import v410 from '../scoring/v4.1.0.json' with { type: 'json' };

const unit = z.number().min(0).max(1);
const pos = z.number().positive();
const pair = z.tuple([unit, unit]).refine(([a, b]) => a < b, 'cut-points must increase');
const matrix = z
  .object({ item: z.string(), codes: z.array(z.string()).min(2), m: z.array(z.array(unit)), withinWithinRequiresSameTradition: z.boolean().optional() })
  .refine((x) => x.m.length === x.codes.length && x.m.every((r) => r.length === x.codes.length), 'matrix must be square over its codes');
const dims = ['INT', 'PSY', 'AFF', 'VAL', 'CON', 'SPI'] as const;
const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm'] as const;
type Cond = { all: Cond[] } | { any: Cond[] } | { item: string; in: string[] } | { profile: 'intention'; in: string[] };
const cond: z.ZodType<Cond> = z.lazy(() =>
  z.union([
    z.strictObject({ all: z.array(cond).min(1) }),
    z.strictObject({ any: z.array(cond).min(1) }),
    z.strictObject({ item: z.string(), in: z.array(z.string()).min(1) }),
    z.strictObject({ profile: z.literal('intention'), in: z.array(z.string()).min(1) }),
  ]),
);
/** D-048 branch rules; "$comment" keys are allowed. */
const branchRule = z.union([
  z.strictObject({ always: z.literal(true) }),
  z.strictObject({ showWhen: cond }),
  z.strictObject({ hideWhen: cond }),
]);

export const scoringConfigSchema = z
  .object({
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    questionnaireVersion: z.string(),
    measurement: z.object({
      rBar: unit, rhoAnchored: unit, sigmaT: pos, muPreference: unit, muCapacity: unit, acqFlag: unit,
      longStringRun: z.int().positive(), fastMedianMs: pos, facetCoverageFloor: unit, unsureCoverage: unit, profileRowRBar: unit,
    }),
    operators: z.object({
      tauMax: unit, tauSlope: unit, thrBase: unit, thrSlope: unit, delta: pos, deltaM: pos, nsTau: unit, defaultImportance: unit,
      jacSaturation: unit, jacMinPicks: z.int().positive(), simOTau: unit, discTau: unit, discDeltaMinus: pos, discDeltaPlus: pos,
      religTauMin: unit, religTauMax: unit, simPOmegaFloor: unit, switchTau: z.record(z.string(), unit),
      beliefIdentityMinImportance: unit, solutionNeedFit: z.object({ match: unit, otherwise: unit }), patElevation: unit,
    }),
    aggregation: z.object({
      baseWeights: z.object({ core: pos, sec: pos, low: pos }), modulatorBase: unit, lambda: unit,
      dimensionCoverageFloor: unit, guardrailCoverage: unit, guardrailRho: unit, conflictNeedWeight: unit,
      boundaryPreferWeight: unit, boundaryVeryImportantWeight: unit,
    }),
    custom: z.object({ rhoC: unit, piCap: unit, unsureCoverage: unit }),
    constraints: z.object({
      scalarZ: pos, scalarCut: unit, rowDimensions: z.record(z.enum(rows), z.enum([...dims, 'PN'])),
      timelineDiscussSteps: z.int().positive(), alcoholMismatchSteps: z.int().positive(),
    }),
    uncertainty: z.object({ kappa: z.number().min(1) }),
    output: z.object({
      bands: z.tuple([z.string(), z.string(), z.string()]),
      pairCutPoints: pair,
      dimensionCutPoints: z.object(Object.fromEntries(dims.map((d) => [d, pair])) as Record<(typeof dims)[number], typeof pair>),
      displayProbability: unit,
      balance: z.object({ small: unit, large: unit, z: pos }),
      confidence: z.object({ high: z.object({ coverage: unit, se: unit }), medium: z.object({ coverage: unit, se: unit }) }),
      unsureShareDrop: unit,
    }),
    orientation: z.object({ reversed: z.array(z.string()) }),
    facets: z.record(
      z.string(),
      z.object({ prior: z.enum(['pref', 'cap']), anchored: z.boolean().optional(), items: z.array(z.tuple([z.string(), z.enum(['+', 'R']), z.enum(['A', 'S'])])).min(1) }),
    ),
    agreementOrder: z.array(z.string()),
    attentionChecks: z.record(z.string(), unit),
    branches: z.record(z.string(), z.union([branchRule, z.string()])).optional(),
    matrices: z.object({
      children: matrix, exclusivity: matrix, career: matrix, roles: matrix, household: matrix, living: matrix,
      cohabiting: matrix, pets: matrix, beliefIdentity: matrix, upbringing: matrix, intention: matrix.nullable(),
      support: z.object({ rowItem: z.string(), colItem: z.string(), rows: z.array(z.string()), cols: z.array(z.string()), m: z.array(z.array(unit)) }),
    }),
  })
  .loose();

export type ScoringConfigData = z.infer<typeof scoringConfigSchema>;

/** Superseded: kept so results stamped 4.0.0 can be reproduced exactly. */
export const SCORING_V4_0_0 = scoringConfigSchema.parse(v400);
/** Superseded (D-033: calibrated pair cut-points; D-040: cap explanation). */
export const SCORING_V4_0_1 = scoringConfigSchema.parse(v401);
/** Live scoring version (D-048: branches not shown are ineligible; D-049: row g intention matrix). */
export const SCORING_V4_1_0 = scoringConfigSchema.parse(v410);

/** Every scoring version by id. TODO(technical architecture §Configuration): admin approval and the
 *  scoring_versions row decide which version is live; until then it is LIVE_SCORING. */
export const SCORING_VERSIONS = { '4.0.0': SCORING_V4_0_0, '4.0.1': SCORING_V4_0_1, '4.1.0': SCORING_V4_1_0 } as const;
export const LIVE_SCORING = SCORING_V4_1_0;

/** The files exactly as stored in scoring_versions.config (before validation strips comment keys). */
export const SCORING_VERSION_FILES: Readonly<Record<keyof typeof SCORING_VERSIONS, unknown>> = { '4.0.0': v400, '4.0.1': v401, '4.1.0': v410 };

import normsSimV1 from '../norms/norms-sim-v1.json' with { type: 'json' };
const family = z.strictObject({ mu: unit, sigma: pos, mse2: z.number().min(0) });
const normsSchema = z
  .object({
    version: z.string(),
    rhoDir: unit,
    O: family,
    I: family,
    dims: z.strictObject({ INT: family, PSY: family, AFF: family, CON: family, VAL: family, SPI: family, PN: family }),
    facetMean: z.record(z.string(), unit),
    facetMeanDefault: unit,
    bandCutsI: pair,
    selectivity: z.strictObject({ mean: unit, sd: pos }),
    levTier: z.strictObject({ mu: unit, sd: pos }),
    display: z.strictObject({
      gateRp: unit,
      z: pos,
      fitStates: z.tuple([unit, unit, unit]),
      levPercentiles: z.tuple([z.number(), z.number()]),
      pnStates: z.strictObject({ met: unit, partly: unit, rho: unit }),
      aggMinFacets: z.number().int().positive(),
      aggLevels: z.tuple([unit, unit]),
      tentativeSE: pos,
    }),
  })
  .passthrough();
/** Math v5 Layer 6.1 norms versions. A session stores the version it was scored with. */
export const NORMS_VERSIONS = { 'norms-sim-v1': normsSchema.parse(normsSimV1) } as const;
export const LIVE_NORMS = NORMS_VERSIONS['norms-sim-v1'];
