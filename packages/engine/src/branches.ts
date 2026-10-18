// Branch display rules (scoring 4.1.0 config "branches"; docs/decisions.md D-048). The questionnaire reads
// the same rules through packages/content/src/branches.ts (the UI may not import the engine); a parity test
// in test/branches.test.ts checks both evaluators agree on every trigger combination.
import type { BranchCondition, BranchRule, ParticipantProfile, ScoringConfig } from './types';

type Answers = ParticipantProfile['answers'];

/** A leaf is true only when the value is present and listed: showWhen hides on unknown, hideWhen shows. */
function holds(c: BranchCondition, ans: Answers, intention: string | null | undefined): boolean {
  if ('all' in c) return c.all.every((x) => holds(x, ans, intention));
  if ('any' in c) return c.any.some((x) => holds(x, ans, intention));
  const v = 'profile' in c ? intention : ans[c.item];
  return typeof v === 'string' && c.in.includes(v);
}

export function branchShown(rule: BranchRule, ans: Answers, intention: string | null | undefined): boolean {
  if ('always' in rule) return true;
  if ('showWhen' in rule) return holds(rule.showWhen, ans, intention);
  return !holds(rule.hideWhen, ans, intention);
}

/** Item ids whose branch is not shown to this person: their facets are ineligible, and any stored answer is ignored. */
export function hiddenItems(cfg: ScoringConfig, ans: Answers, intention: string | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const [item, rule] of Object.entries(cfg.branches ?? {})) {
    if (item.startsWith('$') || typeof rule === 'string') continue;
    if (!branchShown(rule, ans, intention)) out.add(item);
  }
  return out;
}
