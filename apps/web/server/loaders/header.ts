import 'server-only';
import { getCurrentUser } from '@/server/auth/session';
import { getOwnProfile } from '@/server/db/queries/profiles';

/** What the site header needs: whether someone is signed in, their first name and ErosIQ ID. Never throws. */
export async function headerState(): Promise<{ signedIn: boolean; name: string; erosId: string | null; hasProfile: boolean }> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return { signedIn: false, name: '', erosId: null, hasProfile: false };
  const profile = await getOwnProfile(user.id).catch(() => null);
  return { signedIn: true, name: profile?.firstName ?? user.name, erosId: profile?.erosId ?? null, hasProfile: Boolean(profile) };
}
