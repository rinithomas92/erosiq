// Branch display rules for the questionnaire UI (docs/decisions.md D-048). The rules themselves live in the
// scoring config (`branches`), so what is shown and what is scored come from one place. This evaluator
// mirrors packages/engine/src/branches.ts (content may not import the engine); a parity test in
// packages/engine/test/branches.test.ts checks the two agree.

type Cond = { all: Cond[] } | { any: Cond[] } | { item: string; in: string[] } | { profile: 'intention'; in: string[] };
type Rule = { always: true } | { showWhen: Cond } | { hideWhen: Cond };

/** Answers as stored option codes keyed by item id (special options' codes equal their special code). */
export type BranchAnswers = Readonly<Record<string, unknown>>;

function holds(c: Cond, ans: BranchAnswers, intention: string | null | undefined): boolean {
  if ('all' in c) return c.all.every((x) => holds(x, ans, intention));
  if ('any' in c) return c.any.some((x) => holds(x, ans, intention));
  const v = 'profile' in c ? intention : ans[c.item];
  return typeof v === 'string' && c.in.includes(v);
}

/** True when `itemId` is shown to this person. Items without a rule are always shown. */
export function isBranchShown(
  branches: Readonly<Record<string, unknown>> | undefined,
  itemId: string,
  ans: BranchAnswers,
  intention: string | null | undefined,
): boolean {
  const rule = branches?.[itemId] as Rule | string | undefined;
  if (!rule || typeof rule === 'string' || 'always' in rule) return true;
  if ('showWhen' in rule) return holds(rule.showWhen, ans, intention);
  return !holds(rule.hideWhen, ans, intention);
}
