// v5 computation order ("Backend reference"): Layers 1–5 twice (with custom criteria for considerations and
// the narrative; with pi = 0 for scaling, v5 Layer 6.1 "like-for-like"), then Layer 6. Pure, no I/O.
import { normalize, type ItemBank, type ParticipantSnapshot } from './normalize';
import { score } from './output';
import { layer6, type ConstraintRowState, type DirectionInput, type Grade, type Norms, type PersonScores, type SessionScores } from './layer6';
import { BOUNDARY_ROWS, COMPONENTS, DIMS, type DirectionResult, type EngineResult, type ParticipantProfile, type ScoringConfig } from './types';

export interface V5Result {
  /** Full Layers 1–5 result, custom criteria included (stored for audit; considerations come from here). */
  engine: EngineResult;
  /** Layers 1–5 with custom criteria off (pi = 0): the scale every Index is read on. */
  std: EngineResult;
  /** Null when either directional score is missing (a direction below every coverage floor). */
  scores: SessionScores | null;
}

function directionInput(d: DirectionResult): DirectionInput {
  const dims: DirectionInput['dims'] = {};
  for (const k of COMPONENTS) dims[k] = { D: d.dims[k].D, SE: d.dims[k].SE, C: d.dims[k].C, suppressed: d.dims[k].suppressed };
  return { O: d.O, seO: d.seO, dims, W: d.weights, rows: d.facets };
}

const withoutCustom = (p: ParticipantProfile): ParticipantProfile => ({ ...p, customQuestions: [], customAnswers: {} });

function constraintsOf(owner: ParticipantProfile, d: DirectionResult, cfg: ScoringConfig): PersonScores['constraints'] {
  const out: PersonScores['constraints'] = [];
  for (const row of BOUNDARY_ROWS) {
    const b = owner.boundaries[row];
    if (!b || b.severity === 'DOESNT_MATTER') continue;
    const c = d.considerations.find((x) => x.source === 'boundary' && x.row === row);
    out.push({ row, severity: b.severity, state: (c?.state ?? 'CLEAR') as ConstraintRowState, dimension: cfg.constraints.rowDimensions[row] });
  }
  for (const c of d.considerations.filter((x) => x.source === 'custom')) out.push({ row: 'custom', severity: 'CUSTOM', state: c.state, dimension: c.dimension });
  return out;
}

function customMet(d: DirectionResult) {
  const answered = d.custom.filter((c) => c.s !== null);
  return { met: answered.filter((c) => (c.s as number) > 0.5).length, total: answered.length };
}

/** Scores two normalised profiles end to end (Layers 1–6). */
export function scoreV5(a: ParticipantProfile, b: ParticipantProfile, cfg: ScoringConfig, norms: Norms): V5Result {
  const engine = score(a, b, cfg);
  const std = score(withoutCustom(a), withoutCustom(b), cfg);
  const all = [...engine.directions.AB.considerations, ...engine.directions.BA.considerations];
  const grades = Object.fromEntries(DIMS.map((d) => [d, std.dimensions[d].confidence as Grade | null]));
  if (std.directions.AB.O === null || std.directions.BA.O === null) return { engine, std, scores: null };
  const scores = layer6({
    ab: directionInput(std.directions.AB),
    ba: directionInput(std.directions.BA),
    cfg,
    norms,
    versions: { scoring: cfg.version, questionnaire: cfg.questionnaireVersion },
    grades,
    hard: { A: engine.directions.AB.considerations.some((c) => c.state === 'HARD'), B: engine.directions.BA.considerations.some((c) => c.state === 'HARD') },
    considerationDims: all.map((c) => c.dimension),
    pairConstraintState: engine.constraintState,
    // TODO(Math v5 Layer 6.4 "selectivity baseline"): M_X needs one pass over a reference profile set (R_v,
    // 300+ consenting profiles, cached per profile version in profile_selectivity). Not available at launch.
    selectivity: { A: null, B: null },
    custom: { A: customMet(engine.directions.AB), B: customMet(engine.directions.BA) },
    constraints: { A: constraintsOf(a, engine.directions.AB, cfg), B: constraintsOf(b, engine.directions.BA, cfg) },
    quality: { A: engine.quality.A.grade, B: engine.quality.B.grade },
    coverage: { A: engine.directions.AB.coverage, B: engine.directions.BA.coverage },
  });
  return { engine, std, scores };
}

/** The v5 contract: two frozen snapshots + scoring config + item bank + norms version → V5Result. */
export function analyseV5(input: { a: ParticipantSnapshot; b: ParticipantSnapshot; config: ScoringConfig; itemBank: ItemBank; norms: Norms }): V5Result {
  const { a, b, config, itemBank, norms } = input;
  return scoreV5(normalize(a, itemBank, config), normalize(b, itemBank, config), config, norms);
}
