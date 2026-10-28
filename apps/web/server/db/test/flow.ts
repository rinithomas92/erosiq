// Builds real states through the real code paths for integration tests.
import { expect } from 'vitest';
import { asUser, makeUser } from './helpers';

type U = Awaited<ReturnType<typeof makeUser>>;

export async function completeAssessment(u: U, seed: number) {
  const { ASSESSMENT_ITEMS, rowKeys } = await import('@/lib/assessment/flow');
  const { toDraftWrite } = await import('@/server/assessment/answers');
  const { writeDraft, submitDraft } = await import('@/server/db/queries/assessment');
  const batch: { key: string; value: string | string[] | null; ms?: number }[] = [];
  for (const it of ASSESSMENT_ITEMS) {
    const pick = (n: number) => (seed + it.section + n) % n;
    if (it.format === 'MX') for (const r of rowKeys(it)) batch.push({ key: `${it.id}.${r}`, value: it.options[r === 'attention' ? 2 : pick(it.options.length)]!.code, ms: 2000 });
    else if (it.format === 'MS') batch.push({ key: it.id, value: [it.options[0]!.code] });
    else if (it.format === 'TXT') continue;
    else if (it.format === 'CONF') batch.push({ key: '15.2.key-facts', value: 'still-accurate' });
    else batch.push({ key: it.id, value: it.options[pick(Math.min(4, it.options.length))]!.code, ms: 2500 });
  }
  for (let i = 0; i < batch.length; i += 60) await writeDraft(u.id, u.versionId, toDraftWrite(batch.slice(i, i + 60)));
  expect(await submitDraft(u.id, u.versionId, { dropItems: [], confirmation: null })).toBe(true);
  await asUser(u.id, `update assessments set current_version_id = $1, status = 'COMPLETED' where user_id = $2`, [u.versionId, u.id]);
}

/** Two people with a RESULTS_READY connection. */
export async function pairWithResult(tag: string): Promise<{ a: U; b: U; sessionId: string }> {
  const d = await import('@/server/domain/sessions');
  const [a, b] = await Promise.all([makeUser(`${tag}-a`), makeUser(`${tag}-b`)]);
  await Promise.all([completeAssessment(a, 1), completeAssessment(b, 2)]);
  const inv = await d.createInvite(a.id, null);
  if (!inv.ok) throw new Error('invite');
  await d.acceptInvite(b.id, inv.url.split('/i/')[1]!);
  for (const u of [a, b]) {
    const qs = (await d.questionsFor(u.id, inv.sessionId))!.questions.filter((q) => q.required);
    await d.saveSessionAnswers(u.id, inv.sessionId, qs.map((q) => ({ ref: q.ref, kind: q.kind, value: q.options[0]!.code })));
  }
  // Review and confirm: the analysis runs when both have confirmed.
  for (const u of [a, b]) await d.confirmAssessment(u.id, inv.sessionId);
  return { a, b, sessionId: inv.sessionId };
}
