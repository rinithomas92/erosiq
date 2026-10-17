// Seeded generator of normalised profiles for property tests (a lighter port of golden.py).
import type { AnswerValue, ParticipantProfile, ScoringConfig } from '../src/types';
import { BOUNDARY_ROWS, COMPONENTS } from '../src/types';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GRID = [0, 0.25, 0.5, 0.75, 1];
const CATS: Record<string, string[]> = {
  '1.7': ['mostly-thinks-like-me', 'shares-my-core-views-but-challenges-some-of-my-t', 'often-brings-very-different-perspectives', 'NSP'],
  '2.1': ['comfort-reassurance-quickly', 'someone-to-listen-without-trying-to-fix-it', 'practical-solutions', 'space-first-then-conversation', 'mostly-to-process-it-myself'],
  '2.2': ['offer-comfort-and-reassurance', 'listen-without-trying-to-fix-it', 'help-find-practical-solutions', 'give-them-space-then-talk', 'let-them-work-through-it-themselves'],
  '6.6': ['mine-to-take-priority', 'theirs-to-take-priority', 'whichever-situation-fits-better', 'wed-decide-each-time'],
  '6.7': ['mostly-traditional', 'based-on-each-persons-strengths-circumstances', 'as-equally-divided-as-possible', 'WILD'],
  '7.7': ['love-them-i-have-or-want-pets', 'fine-with-them', 'prefer-not', 'cant-allergy-or-strong-preference'],
  '9.2': ['definitely-yes', 'probably-yes', 'UNSURE', 'probably-no', 'definitely-no'],
  '9.10': ['on-our-own', 'near-my-or-their-family', 'with-family-joint-household', 'WILD'],
  '10.1': ['exclusive', 'exclusive-open-to-talking-about-it-later', 'open-to-non-exclusivity', 'UNSURE', 'PNS'],
  '11.7': ['hindu', 'muslim', 'christian', 'other', 'none', 'PNS'],
  '12.1': ['no', 'used-to-not-now', 'occasionally', 'regularly', 'PNS'],
};
const TARGETS = ['2.17', '3.6', '3.8', '5.2', '7.2', '7.4', '8.2', '9.5', '11.5'];

export function makeProfile(seed: number, cfg: ScoringConfig): ParticipantProfile {
  const rnd = mulberry32(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
  const answers: Record<string, AnswerValue> = {};
  for (const spec of Object.values(cfg.facets)) {
    for (const [item] of spec.items) {
      if (item in answers || rnd() < 0.08) continue; // some items skipped
      answers[item] = pick(GRID);
    }
  }
  for (const t of TARGETS) answers[t] = rnd() < 0.15 ? 'NSP' : pick(GRID);
  for (const i of ['4.11', '4.14', '6.2', '9.9', '11.8', '11.9', '8.8', '12.3']) answers[i] = pick(GRID);
  for (const [k, opts] of Object.entries(CATS)) if (rnd() < 0.9) answers[k] = pick(opts);
  answers['10.3'] = pick([0, 0.5, 1, 'WILD']);
  answers['1.8'] = ['books', 'music', 'travel', 'gaming', 'science', 'fashion'].filter(() => rnd() < 0.5);
  for (const r of ['family', 'career-achievement', 'love-partnership', 'stability', 'faith-spirituality']) answers[`6.1.${r}`] = pick(GRID);
  for (const r of ['calm', 'reassure', 'space', 'direct', 'account', 'solution', 'understood']) answers[`5.12.${r}`] = pick(GRID);
  for (let r = 1; r <= 14; r++) answers[`14.1.${r}`] = pick(GRID);
  answers['6.1.attention'] = rnd() < 0.9 ? 0.5 : 1;
  answers['14.1.attention'] = rnd() < 0.9 ? 0.5 : 0;
  return {
    answers,
    priorities: Object.fromEntries(COMPONENTS.map((k) => [k, pick(GRID)])),
    boundaries: Object.fromEntries(
      BOUNDARY_ROWS.map((r) => [r, { severity: pick(['DOESNT_MATTER', 'DOESNT_MATTER', 'PREFER', 'VERY_IMPORTANT'] as const), confirmed: false }]),
    ),
    customQuestions: [],
    customAnswers: {},
    medianResponseMs: pick([1500, 3000, 6000]),
  };
}
