'use server';

import { z } from 'zod';
import { THEME_IDS } from '@/themes';
import { getCurrentUser } from '@/server/auth/session';
import { setUserTheme } from '@/server/db/queries/user-theme';

/** Saves the chosen theme on the signed-in account so it follows them across devices. Anonymous calls do nothing. */
export async function saveTheme(input: { theme: string }): Promise<{ ok: boolean }> {
  const p = z.object({ theme: z.enum(THEME_IDS) }).strict().safeParse(input);
  const user = await getCurrentUser();
  if (!user || !p.success) return { ok: false };
  await setUserTheme(user.id, p.data.theme);
  return { ok: true };
}
