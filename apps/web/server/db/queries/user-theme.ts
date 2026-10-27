import 'server-only';
import { eq } from 'drizzle-orm';
import { authDb } from '../client';
import { user } from '../schema';

/** The theme id saved on the account row (the auth role owns the user table). Validated by the caller. */
export async function setUserTheme(userId: string, theme: string): Promise<void> {
  await authDb().update(user).set({ theme }).where(eq(user.id, userId));
}
