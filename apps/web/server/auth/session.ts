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
  /** The theme saved on the account (themes/index.ts), or null before they pick one. */
  theme: string | null;
  /** The Animations & decorations level saved on the account, or null. */
  decor: string | null;
}

/** A same-site path only (no scheme, no "//"), so a sign-in link can never send someone elsewhere. */
export function safeNext(p: string | null | undefined): string | null {
  return p && p.startsWith('/') && !p.startsWith('//') && !p.startsWith('/\\') &&!p.startsWith('/sign-') ? p : null;
}

/** The signed-in user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const s = await getAuth().api.getSession({ headers: await headers() });
  return s ? { id: s.user.id, email: s.user.email, name: s.user.name, theme: s.user.theme ?? null, decor: s.user.decor ?? null } : null;
});

/** Pages that need a signed-in user. */
export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) {
    const path = (await headers()).get('x-next-path');
    redirect(path && safeNext(path) ? `/sign-in?next=${encodeURIComponent(path)}` : '/sign-in');
  }
  return u;
}

/**
 * The profile read once per request: the header, the layout and every loader share one query (docs/perf).
 * Reads for rendering only; actions that change the profile call getOwnProfile directly.
 */
export const profileOf = cache((userId: string) => getOwnProfile(userId));

/** Pages that need a finished profile (18+ checked, ErosIQ ID issued). */
export async function requireProfile(): Promise<{ user: CurrentUser; profile: OwnProfile }> {
  const user = await requireUser();
  const profile = await profileOf(user.id);
  if (!profile) redirect('/welcome/profile');
  return { user, profile };
}

/** The signed-in user's own profile (or null before onboarding), for server-rendered pages. */
export const getMyProfile = cache(async (): Promise<{ user: CurrentUser; profile: OwnProfile | null }> => {
  const user = await requireUser();
  return { user, profile: await profileOf(user.id) };
});
