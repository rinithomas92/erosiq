'use server';

import { z } from 'zod';
import { DECOR_LEVELS, THEME_IDS } from '@/themes';
import { getCurrentUser } from '@/server/auth/session';
import { setUserDecor, setUserTheme } from '@/server/db/queries/user-theme';

/** Saves the chosen theme on the signed-in account so it follows them across devices. Anonymous calls do nothing. */
export async function saveTheme(input: { theme: string }): Promise<{ ok: boolean }> {
  const p = z.object({ theme: z.enum(THEME_IDS) }).strict().safeParse(input);
  const user = await getCurrentUser();
  if (!user || !p.success) return { ok: false };
  await setUserTheme(user.id, p.data.theme);
  return { ok: true };
}

/** Saves the Animations & decorations level on the signed-in account. Anonymous calls do nothing (the cookie holds it). */
export async function saveDecor(input: { decor: string }): Promise<{ ok: boolean }> {
  const p = z.object({ decor: z.enum(DECOR_LEVELS) }).strict().safeParse(input);
  const user = await getCurrentUser();
  if (!user || !p.success) return { ok: false };
  await setUserDecor(user.id, p.data.decor);
  return { ok: true };
}
