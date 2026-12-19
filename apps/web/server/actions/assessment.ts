'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { isShieldPassed } from '@/server/domain/shield-gate';
import { InvalidAnswer } from '@/server/assessment/answers';
import { DraftClosedError } from '@/server/db/queries/assessment';
import { saveDraftAnswers, startAssessment as start, submitAssessment as submit } from '@/server/domain/assessment';
import type { Missing } from '@/lib/assessment/flow';

// Assessment Server Actions (technical architecture - mvp.md, API surface: getQuestionnaire, saveAnswers,
// submitAssessment, startNewVersion). Results carry only the caller's own outcome, never answers
// (privacy CI test in privacy.unit.test.ts). The questionnaire itself is server-rendered, not an action.

const answerInput = z
  .object({
    key: z.string().min(1).max(80).regex(/^[A-Za-z0-9.-]+$/),
    value: z.union([z.string().min(1).max(80), z.array(z.string().min(1).max(80)).max(20), z.null()]),
    text: z.string().max(2000).nullable().optional(),
    ms: z.number().int().min(0).max(3_600_000).nullable().optional(),
  })
  .strict();
const saveInput = z.object({ versionId: z.uuid(), answers: z.array(answerInput).min(1).max(60) }).strict();

export type SaveAnswersResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'closed' | 'failed' | 'shield' };

/** Batch autosave into the caller's open draft. */
export async function saveAnswers(input: z.input<typeof saveInput>): Promise<SaveAnswersResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!(await isShieldPassed(user.id))) return { ok: false, reason: 'shield' };
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  try {
    await saveDraftAnswers(user.id, parsed.data.versionId, parsed.data.answers);
    return { ok: true };
  } catch (e) {
    if (e instanceof InvalidAnswer) return { ok: false, reason: 'invalid' };
    if (e instanceof DraftClosedError) return { ok: false, reason: 'closed' };
    console.error('saveAnswers failed', { code: (e as { code?: string }).code });
    return { ok: false, reason: 'failed' };
  }
}

export type StartAssessmentResult = { ok: true } | { ok: false; reason: 'signed-out' | 'shield' };

/** Opens the caller's draft: the first version, or a new version copied from the current one (startNewVersion). */
export async function startAssessment(): Promise<StartAssessmentResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!(await isShieldPassed(user.id))) return { ok: false, reason: 'shield' };
  await start(user.id);
  return { ok: true };
}

export type SubmitAssessmentResult =
  | { ok: true; versionNo: number }
  | { ok: false; reason: 'signed-out' | 'no-draft' | 'shield' }
  | { ok: false; reason: 'incomplete'; missing: Missing[] };

/** Freezes the draft as a new version (architecture: "Submit creates a frozen version"). */
export async function submitAssessment(): Promise<SubmitAssessmentResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!(await isShieldPassed(user.id))) return { ok: false, reason: 'shield' };
  return submit(user.id);
}
