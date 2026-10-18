// Engine contract types. The engine imports nothing outside this package (layer rule 1), so the scoring
// config shape is declared here; packages/content validates the JSON against it with Zod.

export const DIMS = ['INT', 'PSY', 'AFF', 'VAL', 'CON', 'SPI'] as const;
export const COMPONENTS = [...DIMS, 'PN'] as const;
export type Dim = (typeof DIMS)[number];
export type Component = (typeof COMPONENTS)[number];

export type SpecialCode = 'NSP' | 'WILD' | 'UNSURE' | 'PNS';
/** Normalised answer: ordered → number in [0,1] (agreement raw, unreversed; orientation applied),
 *  categorical → option code, special → SpecialCode, multi-select → list of codes. */
export type AnswerValue = number | string | readonly string[];

export type Severity = 'DOESNT_MATTER' | 'PREFER' | 'VERY_IMPORTANT' | 'NON_NEGOTIABLE';
export type BoundaryRow = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l' | 'm';
export const BOUNDARY_ROWS: readonly BoundaryRow[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm'];

export type CustomQuestion =
  | (CustomBase & { format: 'yes_no'; acceptable: 'yes' | 'no' })
  | (CustomBase & { format: 'single_choice'; acceptable: Record<string, 'ideal' | 'acceptable' | 'not'> })
  | (CustomBase & { format: 'scale'; acceptable: { direction: 'at_least' | 'about' | 'at_most'; level: number } })
  | (CustomBase & { format: 'free_text'; acceptable?: undefined });
interface CustomBase {
  id: string;
  /** Importance i on [0, 1]. */
  importance: number;
  isLimit: boolean;
  /** Reviewed template id; only templated factual limits can become hard conflicts. */
  templateId: string | null;
  dimension: string | null;
}

/** One participant's frozen inputs, normalised (see normalize.ts). Never leaves the server. */
export interface ParticipantProfile {
  answers: Readonly<Record<string, AnswerValue>>;
  /** 15.1 ratings on [0, 1] keyed by component. */
  priorities: Partial<Record<Component, number>>;
  /** 12.7 severities + 15.2 confirmation. */
  boundaries: Partial<Record<BoundaryRow, { severity: Severity; confirmed: boolean }>>;
  /** Questions this person wrote for their partner. */
  customQuestions: readonly CustomQuestion[];
  /** This person's answers to the partner's custom questions, keyed by question id. */
  customAnswers: Readonly<Record<string, number | string>>;
  medianResponseMs: number | null;
  /** Profile relationship intention code (Branding wireframe 03), frozen with the snapshot. Read only by branch
   *  rules and boundary row g (scoring 4.1.0); never a scored facet and never shown to the partner. */
  intention?: string | null;
}

export type BranchCondition =
  | { all: BranchCondition[] }
  | { any: BranchCondition[] }
  | { item: string; in: string[] }
  | { profile: 'intention'; in: string[] };
export type BranchRule = { always: true } | { showWhen: BranchCondition } | { hideWhen: BranchCondition };

type Pair = [number, number];
export interface CatMatrix {
  item: string;
  codes: string[];
  m: number[][];
  withinWithinRequiresSameTradition?: boolean;
}

/** packages/content/scoring/v4.0.0.json (Math v4 parameter register). */
export interface ScoringConfig {
  version: string;
  questionnaireVersion: string;
  measurement: {
    rBar: number; rhoAnchored: number; sigmaT: number; muPreference: number; muCapacity: number; acqFlag: number;
    longStringRun: number; fastMedianMs: number; facetCoverageFloor: number; unsureCoverage: number; profileRowRBar: number;
  };
  operators: {
    tauMax: number; tauSlope: number; thrBase: number; thrSlope: number; delta: number; deltaM: number; nsTau: number;
    defaultImportance: number; jacSaturation: number; jacMinPicks: number; simOTau: number; discTau: number;
    discDeltaMinus: number; discDeltaPlus: number; religTauMin: number; religTauMax: number; simPOmegaFloor: number;
    switchTau: Record<string, number>; beliefIdentityMinImportance: number;
    solutionNeedFit: { match: number; otherwise: number }; patElevation: number;
  };
  aggregation: {
    baseWeights: { core: number; sec: number; low: number }; modulatorBase: number; lambda: number;
    dimensionCoverageFloor: number; guardrailCoverage: number; guardrailRho: number; conflictNeedWeight: number;
    boundaryPreferWeight: number; boundaryVeryImportantWeight: number;
  };
  custom: { rhoC: number; piCap: number; unsureCoverage: number };
  constraints: {
    scalarZ: number; scalarCut: number; rowDimensions: Record<BoundaryRow, string>;
    timelineDiscussSteps: number; alcoholMismatchSteps: number;
  };
  uncertainty: { kappa: number };
  output: {
    bands: [string, string, string];
    pairCutPoints: Pair;
    dimensionCutPoints: Record<Dim, Pair>;
    displayProbability: number;
    balance: { small: number; large: number; z: number };
    confidence: { high: { coverage: number; se: number }; medium: { coverage: number; se: number } };
    unsureShareDrop: number;
  };
  orientation: { reversed: string[] };
  facets: Record<string, { prior: 'pref' | 'cap'; anchored?: boolean; items: [string, '+' | 'R', 'A' | 'S'][] }>;
  agreementOrder: string[];
  attentionChecks: Record<string, number>;
  /** Scoring 4.1.0+: display rules for scored branched items (D-048). Absent in 4.0.x. "$" keys are comments. */
  branches?: Record<string, BranchRule | string>;
  matrices: {
    children: CatMatrix;
    support: { rowItem: string; colItem: string; rows: string[]; cols: string[]; m: number[][] };
    exclusivity: CatMatrix; career: CatMatrix; roles: CatMatrix; household: CatMatrix; living: CatMatrix;
    cohabiting: CatMatrix; pets: CatMatrix; beliefIdentity: CatMatrix; upbringing: CatMatrix;
    intention: CatMatrix | null;
  };
}

// ---------------------------------------------------------------- results (full precision, internal)
export interface Estimate { x: number; se: number; c: number; rho: number; items: string[] }

export interface FacetRecord {
  dim: Component;
  facet: string;
  /** Owner's weight nu = b * m(i). */
  w: number;
  /** Coverage; 0 when not scorable. */
  c: number;
  /** Fit in [0,1]; null = eligible but not scorable (lowers coverage, never scores zero). */
  s: number | null;
  se: number;
  rho: number | null;
  /** Item IDs behind the fit, for audit only. */
  items: string[];
  cat: number;
  unsure: number;
}

export interface DimensionScore {
  D: number | null; SE: number | null; C: number; meanRho: number | null; suppressed: boolean; cat: number; unsure: number;
}

export type ConsiderationState = 'DISCUSS' | 'SOFT' | 'HARD';
export interface Consideration {
  source: 'boundary' | 'custom';
  /** 12.7 row letter, or the custom question id. Owner-only. */
  row: string;
  dimension: string;
  state: ConsiderationState;
}

export interface CustomScore { id: string; nu: number; s: number | null; c: number }

export interface DirectionResult {
  facets: FacetRecord[];
  dims: Record<Component, DimensionScore>;
  weights: Partial<Record<Component, number>>;
  rawWeights: Record<Component, number>;
  guardrailed: Component[];
  O: number | null;
  seO: number | null;
  pi: number;
  custom: CustomScore[];
  considerations: Consideration[];
  coverage: number;
}

export type QualityGrade = 'Good' | 'Caution' | 'Poor';
export interface Quality {
  grade: QualityGrade; acq: number; attentionFailures: number; longestRun: number; longString: boolean; fast: boolean;
}

export interface BandDisplay { lower: string; upper: string; probabilities: number[] }

export interface SharedDimension {
  D: number | null; SE: number | null; C: number; band: BandDisplay | null; confidence: 'Low' | 'Medium' | 'High' | null;
}

export interface PairResult {
  I: number; seI: number; delta: number; seDelta: number; band: BandDisplay;
  /** Band before any hard-conflict cap (audit). */
  uncapped: { lower: string; upper: string };
  capped: boolean;
  /** D-040: dimensions whose own band is higher than the capped pair band; non-empty means the report shows
   *  copy PAIR-CAP-01 next to the pair band. Names a dimension only, never the declaration. */
  capNote: string[];
  balance: 'Balanced' | 'Somewhat uneven' | 'Notably uneven';
}

/** Everything v4 stores at full precision. Contains no raw answers. */
export interface EngineResult {
  scoringVersion: string;
  kappa: number;
  quality: { A: Quality; B: Quality };
  reviewBeforeReport: { A: boolean; B: boolean };
  /** Directional scores: INTERNAL ONLY. Never sent to either person. */
  directions: { AB: DirectionResult; BA: DirectionResult };
  dimensions: Record<Dim, SharedDimension>;
  pair: PairResult | null;
  constraintState: 'CLEAR' | ConsiderationState;
}
