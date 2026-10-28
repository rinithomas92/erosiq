'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { clearInviteCookie, setInviteCookie } from '@/server/auth/invite-cookie';
import { getOwnProfile } from '@/server/db/queries/profiles';
import { listOwnConnections } from '@/server/db/queries/sessions';
import {
  acceptInvite as accept,
  analyseSession,
  answerRequest as answer,
  cancelSession,
  confirmAssessment,
  createInvite as create,
  declineInvite as decline,
  inviteLinkFor,
  requestById,
  saveSessionAnswers as saveAnswers,
} from '@/server/domain/sessions';

// Session Server Actions (technical architecture - mvp.md, API surface: createSession(partnerErosId),
// createInvite, acceptInvite, declineInvite, cancelSession, saveSessionAnswers). Results say only what
// happened; they never carry the other person's data.

const uuid = z.uuid();
const token = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/);

export type CreateInviteResult = { ok: true; url: string; sessionId: string } | { ok: false; reason: 'signed-out' | 'invalid' | 'rate-limited' };

export async function createInvite(input: { label?: string | null; email?: string | null }): Promise<CreateInviteResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const p = z
    .object({ label: z.string().trim().max(40).nullable().optional(), email: z.union([z.email().max(200), z.literal(''), z.null()]).optional() })
    .strict()
    .safeParse(input);
  if (!p.success) return { ok: false, reason: 'invalid' };
  const r = await create(user.id, p.data.label || null, p.data.email || null);
  return r.ok ? { ok: true, url: r.url, sessionId: r.sessionId } : { ok: false, reason: r.reason };
}

export type InviteLinkResult = { ok: true; url: string | null } | { ok: false };

export async function getInviteLink(input: { sessionId: string }): Promise<InviteLinkResult> {
  const user = await getCurrentUser();
  const id = uuid.safeParse(input.sessionId);
  if (!user || !id.success) return { ok: false };
  const r = await inviteLinkFor(user.id, id.data);
  return { ok: true, url: r?.url || null };
}

export type RequestConnectionResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'rate-limited' };

/** createSession(partnerErosId): the same answer whether or not the ID exists. */
export async function requestConnection(input: { erosId: string }): Promise<RequestConnectionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const p = z
    .object({ erosId: z.string().trim().toUpperCase().regex(/^ER-?[0-9A-HJKMNP-TV-Z]{5}$/) })
    .strict()
    .safeParse(input);
  if (!p.success) return { ok: false, reason: 'invalid' };
  const id = p.data.erosId.startsWith('ER-') ? p.data.erosId : `ER-${p.data.erosId.slice(2)}`;
  return requestById(user.id, id);
}

export type SimpleResult = { ok: boolean };

export async function answerRequest(input: { sessionId: string; accept: boolean }): Promise<SimpleResult> {
  const user = await getCurrentUser();
  const p = z.object({ sessionId: uuid, accept: z.boolean() }).strict().safeParse(input);
  if (!user || !p.success) return { ok: false };
  return { ok: await answer(user.id, p.data.sessionId, p.data.accept) };
}

export type AcceptInviteResult =
  | { ok: true; sessionId: string }
  | { ok: false; reason: 'sign-in' | 'profile' | 'invalid' | 'unavailable' | 'own-invite' | 'already-connected' };

/** Signed out or without a profile: remember the invite in a signed cookie and send them to sign in first. */
export async function acceptInvite(input: { token: string }): Promise<AcceptInviteResult> {
  const t = token.safeParse(input.token);
  if (!t.success) return { ok: false, reason: 'invalid' };
  const user = await getCurrentUser();
  if (!user) {
    await setInviteCookie(t.data);
    return { ok: false, reason: 'sign-in' };
  }
  if (!(await getOwnProfile(user.id))) {
    await setInviteCookie(t.data);
    return { ok: false, reason: 'profile' };
  }
  const r = await accept(user.id, t.data);
  await clearInviteCookie();
  return r;
}

export async function declineInvite(input: { token: string }): Promise<SimpleResult> {
  const t = token.safeParse(input.token);
  if (!t.success) return { ok: false };
  const user = await getCurrentUser();
  const ok = await decline(t.data, user?.id ?? null);
  await clearInviteCookie();
  return { ok };
}

export async function cancelConnection(input: { sessionId: string }): Promise<SimpleResult> {
  const user = await getCurrentUser();
  const id = uuid.safeParse(input.sessionId);
  if (!user || !id.success) return { ok: false };
  return { ok: await cancelSession(user.id, id.data) };
}

const sessionAnswer = z
  .object({
    ref: z.string().min(1).max(64),
    kind: z.enum(['section_17', 'session_question', 'custom_question']),
    value: z.string().min(1).max(64).nullable(),
    text: z.string().max(1000).nullable().optional(),
  })
  .strict();

export type SaveSessionAnswersResult = { ok: true; resultsReady: boolean } | { ok: false; reason: 'signed-out' | 'invalid' | 'closed' };

export async function saveSessionAnswers(input: { sessionId: string; answers: z.input<typeof sessionAnswer>[] }): Promise<SaveSessionAnswersResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const p = z.object({ sessionId: uuid, answers: z.array(sessionAnswer).min(1).max(40) }).strict().safeParse(input);
  if (!p.success) return { ok: false, reason: 'invalid' };
  const r = await saveAnswers(user.id, p.data.sessionId, p.data.answers);
  return r.ok ? { ok: true, resultsReady: r.results } : r;
}

/** A failed analysis can be retried from the connection page; the frozen snapshots give the same output. */
export async function retryAnalysis(input: { sessionId: string }): Promise<SimpleResult> {
  const user = await getCurrentUser();
  const id = uuid.safeParse(input.sessionId);
  if (!user || !id.success) return { ok: false };
  if (!(await listOwnConnections(user.id, id.data)).length) return { ok: false }; // participants only (RLS)
  return { ok: (await analyseSession(id.data)) === 'results' };
}

export type ConfirmAssessmentResult = { ok: true; results: boolean } | { ok: false; reason: 'signed-out' | 'invalid' | 'closed' | 'incomplete' | 'already' };

/** Review and confirm: freezes the caller's assessment version for this connection. */
export async function confirmMyAssessment(input: { sessionId: string }): Promise<ConfirmAssessmentResult> {
  const user = await getCurrentUser();
  const id = uuid.safeParse(input.sessionId);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!id.success) return { ok: false, reason: 'invalid' };
  return confirmAssessment(user.id, id.data);
}
