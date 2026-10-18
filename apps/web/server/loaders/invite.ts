import 'server-only';
import { getCurrentUser } from '@/server/auth/session';
import { readInviteCookie } from '@/server/auth/invite-cookie';
import { getOwnProfile } from '@/server/db/queries/profiles';
import { previewInvite, type InvitePreview } from '@/server/domain/sessions';

// Invitation data for pages: the landing (05), the sign-in banner, and the post-sign-in return to the
// accept screen ("Invite context survives login").

const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

export async function invitePage(token: string): Promise<{ preview: InvitePreview; signedIn: boolean; hasProfile: boolean }> {
  const user = await getCurrentUser();
  const preview = TOKEN.test(token) ? await previewInvite(token, user?.id ?? null) : ({ ok: false } as const);
  return { preview, signedIn: Boolean(user), hasProfile: user ? Boolean(await getOwnProfile(user.id)) : false };
}

/** The inviter's first name for the sign-in banner, when an invite is waiting in the cookie. */
export async function pendingInviterName(): Promise<string | null> {
  const token = await readInviteCookie();
  if (!token) return null;
  const p = await previewInvite(token, null);
  return p.ok ? p.inviterName : null;
}

/** Where a signed-in person with a profile should go to accept a remembered invite, if anywhere. */
export async function pendingInvitePath(userId: string): Promise<string | null> {
  const token = await readInviteCookie();
  if (!token) return null;
  const p = await previewInvite(token, userId);
  return p.ok && !p.mine ? `/i/${token}` : null;
}
