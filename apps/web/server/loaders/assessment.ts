import 'server-only';
import { cache } from 'react';
import { requireProfile } from '@/server/auth/session';
import { toAnswers } from '@/server/assessment/answers';
import { toView, type CustomQuestionView } from '@/server/assessment/custom';
import { getOwnAssessment } from '@/server/db/queries/assessment';
import { listOwnPersonalQuestions } from '@/server/db/queries/custom-questions';
import { liveScoring } from '@/server/domain/scoring';
import type { Answers } from '@/lib/assessment/flow';

// Server-rendered data for the caller's own assessment pages. Own data only, passed as props; never an
// action payload.

export interface EditorState {
  firstName: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  /** The open draft, if any. */
  draft: { id: string; versionNo: number } | null;
  /** The latest submitted version, if any. */
  current: { id: string; versionNo: number; submittedAt: Date | null } | null;
  versions: { versionNo: number; status: 'IN_PROGRESS' | 'SUBMITTED'; submittedAt: Date | null; createdAt: Date }[];
  /** Answers of the draft, else of the current version. */
  answers: Answers;
  intention: string | null;
  branches: Record<string, unknown> | undefined;
}

export const getEditorState = cache(async (): Promise<EditorState> => {
  const { user, profile } = await requireProfile();
  const { assessment, open, contents } = await getOwnAssessment(user.id);
  const draft = open?.status === 'IN_PROGRESS' ? { id: open.id, versionNo: open.versionNo } : null;
  const cur = assessment.versions.find((v) => v.id === assessment.currentVersionId) ?? null;
  return {
    firstName: profile.firstName,
    status: assessment.status,
    draft,
    current: cur ? { id: cur.id, versionNo: cur.versionNo, submittedAt: cur.submittedAt } : null,
    versions: assessment.versions.map((v) => ({ versionNo: v.versionNo, status: v.status, submittedAt: v.submittedAt, createdAt: v.createdAt })),
    answers: toAnswers(contents),
    intention: profile.relationshipIntention,
    branches: (await liveScoring()).branches,
  };
});

export const getOwnCustomQuestions = cache(async (): Promise<CustomQuestionView[]> => {
  const { user } = await requireProfile();
  return (await listOwnPersonalQuestions(user.id)).map(toView);
});
