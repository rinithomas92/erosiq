import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { requireProfile, requireUser } from '@/server/auth/session';
import { NO_BADGES, badgesFor, getOwnShield, type Badges, type OwnShield } from '@/server/db/queries/shield';
import { getSessionParticipants } from '@/server/db/queries/sessions';
import { contactPlan, hasAppeal, startShield, type ContactPlan } from '@/server/domain/shield';
import { caseDetail, introView, moderationQueue, type CaseView, type IntroView, type QueueView } from '@/server/domain/shield-safety';
import { shieldPolicy } from '@/server/shield/policy';
import { requestSignals } from '@/server/shield/request';
import { e2eTestMode } from '@/server/test-mode';

// Server-rendered ErosShield data. A person reads their own status; a partner is only ever a yes/no badge set.

export type ShieldStep = 'contact' | 'selfie' | 'status';

/** Where this person should go next (the /shield/verify router sends them there). */
export function nextStep(s: OwnShield | null): ShieldStep {
  if (!s) return 'contact';
  if (s.level === 'RESTRICTED') return 'status';
  if (!s.phoneVerified || !s.emailVerified) return 'contact';
  if (s.level === 'PASSED' || s.level === 'NEEDS_REVIEW') return 'status';
  return s.livenessPassed ? 'status' : 'selfie';
}

/** Their own ErosShield row, created on first visit. Cached for the request. */
export const ownShield = cache(async (userId: string): Promise<OwnShield | null> => {
  const existing = await getOwnShield(userId);
  if (existing) return existing;
  await startShield(userId, await requestSignals());
  return getOwnShield(userId);
});

export async function verifyPage() {
  const { user, profile } = await requireProfile();
  const own = await ownShield(user.id);
  return { user, profile, own, policyMode: shieldPolicy().mode, devTools: process.env.NODE_ENV !== 'production' || e2eTestMode() };
}

export async function contactPage(): Promise<{ own: OwnShield; plan: ContactPlan } | null> {
  const { user } = await requireProfile();
  const own = await ownShield(user.id);
  const plan = await contactPlan(user.id, await requestSignals());
  return own && plan ? { own, plan } : null;
}

export async function statusPage() {
  const { user, profile } = await requireProfile();
  const own = await ownShield(user.id);
  return { user, profile, own, appealOpen: own?.level === 'NEEDS_REVIEW' ? await hasAppeal(user.id) : false, devTools: process.env.NODE_ENV !== 'production' || e2eTestMode() };
}

/** The assessment is behind ErosShield: anyone who has not passed is sent to finish it first. */
export async function requireShieldPassed(): Promise<void> {
  const user = await requireUser();
  const own = await getOwnShield(user.id);
  if (own?.level !== 'PASSED') redirect('/shield/verify');
}

/** Badges for me and the other person in one connection (yes/no, never data), plus report/block/intro state. */
export async function connectionShield(userId: string, sessionId: string): Promise<{ mine: Badges; theirs: Badges; blocked: boolean; intro: IntroView } | null> {
  const p = await getSessionParticipants(userId, sessionId);
  if (!p) return null;
  const m = await badgesFor(userId, p.partnerId ? [userId, p.partnerId] : [userId]);
  return { mine: m.get(userId) ?? NO_BADGES, theirs: p.partnerId ? (m.get(p.partnerId) ?? NO_BADGES) : NO_BADGES, blocked: false, intro: await introView(userId, sessionId) };
}

export async function ownBadges(userId: string): Promise<Badges> {
  return (await badgesFor(userId, [userId])).get(userId) ?? NO_BADGES;
}

// ---------------------------------------------------------------- moderation

export async function moderationPage(all: boolean): Promise<QueueView | null> {
  const user = await requireUser();
  return moderationQueue(user.id, !all);
}

export async function moderationCase(caseId: string): Promise<CaseView | null> {
  const user = await requireUser();
  return caseDetail(user.id, caseId);
}
