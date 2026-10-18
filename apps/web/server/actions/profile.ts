'use server';

import { z } from 'zod';
import { AVATAR_KEYS, GENDER_OPTIONS, INTENTION_OPTIONS, ORIENTATION_OPTIONS } from '@erosiq/content';
import { getCurrentUser } from '@/server/auth/session';
import { completeProfile } from '@/server/domain/profile';
import { toIsoDate } from '@/server/domain/identity';

const code = <T extends readonly { code: string }[]>(opts: T) => z.enum(opts.map((o) => o.code) as [T[number]['code'], ...T[number]['code'][]]);

/** Zod strict input (architecture: "Zod on every action"). */
const profileInput = z
  .object({
    firstName: z.string().trim().min(1, 'Add your first name.').max(40, 'Keep it under 40 characters.'),
    day: z.coerce.number().int().min(1).max(31),
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(1900).max(new Date().getUTCFullYear()),
    gender: code(GENDER_OPTIONS).nullable(),
    orientation: code(ORIENTATION_OPTIONS).nullable(),
    intention: code(INTENTION_OPTIONS).nullable(),
    avatarKey: z.enum(AVATAR_KEYS),
  })
  .strict();

export type ProfileInput = z.input<typeof profileInput>;

/** Returns only the caller's own outcome: never another person's data (privacy CI test, actions.unit.test.ts). */
export type SaveProfileResult =
  | { ok: true; created: boolean }
  | { ok: false; reason: 'underage' }
  | { ok: false; reason: 'invalid'; fieldErrors: Partial<Record<'firstName' | 'dateOfBirth' | 'form', string>> }
  | { ok: false; reason: 'signed-out' };

export async function saveProfile(input: ProfileInput): Promise<SaveProfileResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors;
    return {
      ok: false,
      reason: 'invalid',
      fieldErrors: {
        ...(f.firstName?.[0] ? { firstName: f.firstName[0] } : {}),
        ...(f.day || f.month || f.year ? { dateOfBirth: 'Enter a real date of birth.' } : {}),
        ...(!f.firstName && !f.day && !f.month && !f.year ? { form: 'Something on this page needs another look.' } : {}),
      },
    };
  }
  const p = parsed.data;
  const dateOfBirth = toIsoDate(p.day, p.month, p.year);
  if (!dateOfBirth) return { ok: false, reason: 'invalid', fieldErrors: { dateOfBirth: 'Enter a real date of birth.' } };
  return completeProfile(user.id, {
    firstName: p.firstName,
    dateOfBirth,
    gender: p.gender,
    orientation: p.orientation,
    relationshipIntention: p.intention,
    avatarKey: p.avatarKey,
  });
}
