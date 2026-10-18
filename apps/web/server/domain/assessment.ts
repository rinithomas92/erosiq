import 'server-only';
import { EVENTS, isBranchShown, LEGAL_VERSIONS } from '@erosiq/content';
import { QUESTIONNAIRE_VERSION } from '@erosiq/content/item-bank';
import { LIVE_SCORING } from '@erosiq/content/scoring';
import { ASSESSMENT_ITEMS, missingForSubmit, type Missing } from '@/lib/assessment/flow';
import { toAnswers, toDraftWrite, type IncomingAnswer } from '@/server/assessment/answers';
import { getOwnAssessment, openDraft, submitDraft, writeDraft } from '@/server/db/queries/assessment';
import { recordEvent } from '@/server/db/queries/events';
import { getOwnProfile } from '@/server/db/queries/profiles';
import { runGatesFor } from './sessions';

// Assessment lifecycle (technical architecture - mvp.md, Build plan step 4): open a draft, autosave into
// it, submit to freeze it. Submitting also runs the completion gate for every open session.

export async function startAssessment(userId: string): Promise<{ versionId: string; created: boolean }> {
  const d = await openDraft(userId, QUESTIONNAIRE_VERSION, LEGAL_VERSIONS.assessment_notice);
  if (d.created && d.versionNo === 1) await recordEvent(userId, EVENTS.assessmentStarted);
  return { versionId: d.id, created: d.created };
}

export async function saveDraftAnswers(userId: string, versionId: string, batch: readonly IncomingAnswer[]): Promise<void> {
  await writeDraft(userId, versionId, toDraftWrite(batch));
}

export type SubmitOutcome = { ok: true; versionNo: number } | { ok: false; reason: 'no-draft' } | { ok: false; reason: 'incomplete'; missing: Missing[] };

export async function submitAssessment(userId: string): Promise<SubmitOutcome> {
  const [{ open, contents }, profile] = await Promise.all([getOwnAssessment(userId), getOwnProfile(userId)]);
  if (!open || open.status !== 'IN_PROGRESS') return { ok: false, reason: 'no-draft' };
  const answers = toAnswers(contents);
  const intention = profile?.relationshipIntention ?? null;
  const ctx = { answers, intention, branches: LIVE_SCORING.branches };
  const missing = missingForSubmit(ctx);
  if (missing.length) return { ok: false, reason: 'incomplete', missing };

  // D-048: answers to branches that are not shown are not kept in the frozen version.
  const codes = Object.fromEntries(Object.entries(answers).filter(([, v]) => typeof v === 'string'));
  const dropItems = ASSESSMENT_ITEMS.filter((i) => i.stage === 'Branched' && !isBranchShown(LIVE_SCORING.branches, i.id, codes, intention)).map((i) => i.id);
  const conf = answers['15.2.non-negotiables'];
  const confirmation = conf === 'treat-as-firm-boundaries' ? 'FIRM' : conf === 'review-them-first' ? 'REVIEW_FIRST' : null;

  const ok = await submitDraft(userId, open.id, { dropItems, confirmation });
  if (!ok) return { ok: false, reason: 'no-draft' };
  await recordEvent(userId, EVENTS.assessmentSubmitted);
  // "Submit freezes the version and runs the completion gate for every open session" (architecture: API surface).
  await runGatesFor(userId);
  return { ok: true, versionNo: open.versionNo };
}
