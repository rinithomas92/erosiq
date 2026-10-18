'use server';

import { z } from 'zod';
import { LEGAL_VERSIONS } from '@erosiq/content';
import { getCurrentUser } from '@/server/auth/session';
import { markAllRead, recordResearchConsent, setPhotoKey, setReminderEmails } from '@/server/db/queries/account';
import { deleteAccount as remove } from '@/server/domain/account';

// deleteAccount, recordConsent (research opt-in) and markRead (technical architecture - mvp.md, API surface).

export type AccountActionResult = { ok: boolean };

/** Needs the person to type DELETE; the screen explains what goes for both people first. */
export async function deleteAccount(input: { confirm: string }): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user || !z.object({ confirm: z.literal('DELETE') }).strict().safeParse(input).success) return { ok: false };
  await remove(user.id);
  return { ok: true };
}

export async function setResearchConsent(input: { granted: boolean }): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  const p = z.object({ granted: z.boolean() }).strict().safeParse(input);
  if (!user || !p.success) return { ok: false };
  await recordResearchConsent(user.id, p.data.granted, LEGAL_VERSIONS.privacy_notice);
  return { ok: true };
}

export async function markNotificationsRead(): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  await markAllRead(user.id);
  return { ok: true };
}

export async function setReminderPreference(input: { on: boolean }): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  const p = z.object({ on: z.boolean() }).strict().safeParse(input);
  if (!user || !p.success) return { ok: false };
  await setReminderEmails(user.id, p.data.on);
  return { ok: true };
}

/** Saves (or with null, removes) the caller's uploaded photo; the key must be one issued to them. */
export async function savePhoto(input: { key: string | null }): Promise<AccountActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const key = input.key;
  const prefix = `avatars/${user.id}/`;
  if (key !== null && !(key.startsWith(prefix) && /^[0-9a-f]{24}\.(jpeg|png|webp)$/.test(key.slice(prefix.length)))) return { ok: false };
  await setPhotoKey(user.id, key);
  return { ok: true };
}
