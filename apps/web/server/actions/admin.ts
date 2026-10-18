'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { adminRegenerate } from '@/server/domain/ops';
import { approveVersion, makeLive } from '@/server/domain/scoring';

// Admin area actions (technical architecture - mvp.md, "Admin area"): approve scoring versions and trigger a
// report regeneration. Role checks happen in the domain; every call is audit-logged.

export type AdminActionResult = { ok: true } | { ok: false; reason: string };

const version = z.string().regex(/^\d+\.\d+\.\d+$/);

export async function approveScoringVersion(input: { id: string }): Promise<AdminActionResult> {
  const user = await getCurrentUser();
  const p = version.safeParse(input.id);
  if (!user || !p.success) return { ok: false, reason: 'invalid' };
  return approveVersion(user.id, p.data);
}

export async function makeScoringVersionLive(input: { id: string }): Promise<AdminActionResult> {
  const user = await getCurrentUser();
  const p = version.safeParse(input.id);
  if (!user || !p.success) return { ok: false, reason: 'invalid' };
  return makeLive(user.id, p.data);
}

export async function regenerateReport(input: { sessionId: string }): Promise<AdminActionResult> {
  const user = await getCurrentUser();
  const p = z.uuid().safeParse(input.sessionId);
  if (!user || !p.success) return { ok: false, reason: 'invalid' };
  return adminRegenerate(user.id, p.data);
}
