import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getOwnProfile, type OwnProfile } from '@/server/db/queries/profiles';
import { getAuth } from './auth';

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
}

/** The signed-in user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const s = await getAuth().api.getSession({ headers: await headers() });
  return s ? { id: s.user.id, email: s.user.email, name: s.user.name } : null;
});

/** Pages that need a signed-in user. */
export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect('/sign-in');
  return u;
}

/** Pages that need a finished profile (18+ checked, ErosIQ ID issued). */
export async function requireProfile(): Promise<{ user: CurrentUser; profile: OwnProfile }> {
  const user = await requireUser();
  const profile = await getOwnProfile(user.id);
  if (!profile) redirect('/welcome/profile');
  return { user, profile };
}

/** The signed-in user's own profile (or null before onboarding), for server-rendered pages. */
export const getMyProfile = cache(async (): Promise<{ user: CurrentUser; profile: OwnProfile | null }> => {
  const user = await requireUser();
  return { user, profile: await getOwnProfile(user.id) };
});
