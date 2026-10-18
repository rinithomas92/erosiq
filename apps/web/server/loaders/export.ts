import 'server-only';
import { toAnswers } from '@/server/assessment/answers';
import { toView } from '@/server/assessment/custom';
import { ownConsents, ownNotifications } from '@/server/db/queries/account';
import { getOwnAssessment } from '@/server/db/queries/assessment';
import { listOwnPersonalQuestions } from '@/server/db/queries/custom-questions';
import { getOwnProfile } from '@/server/db/queries/profiles';
import { listOwnConnections, ownSessionAnswers } from '@/server/db/queries/sessions';

// "Download my data": everything ErosIQ holds that is the caller's own, read through RLS as the caller.
// Shared results describe both people and are included only as the bands both of them already see.

export async function exportMyData(userId: string, email: string) {
  const [profile, assessment, questions, connections, consents, notifications] = await Promise.all([
    getOwnProfile(userId),
    getOwnAssessment(userId),
    listOwnPersonalQuestions(userId),
    listOwnConnections(userId),
    ownConsents(userId),
    ownNotifications(userId, 500),
  ]);
  const sessions = await Promise.all(
    connections.map(async (c) => ({
      id: c.id,
      state: c.state,
      createdAt: c.createdAt,
      yourAnswersForThisConnection: (await ownSessionAnswers(userId, c.id)).map((a) => ({ kind: a.kind, question: a.questionRef, value: a.value ?? a.code ?? (a.valueEnc ? '(free text)' : null) })),
    })),
  );
  return {
    exportedAt: new Date().toISOString(),
    account: { email },
    profile,
    assessment: { status: assessment.assessment.status, versions: assessment.assessment.versions, latestAnswers: toAnswers(assessment.contents) },
    yourQuestionsForOthers: questions.map(toView),
    connections: sessions,
    consents,
    notifications,
  };
}
