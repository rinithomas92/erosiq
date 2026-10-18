import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

// "Invite context survives login" (technical architecture - mvp.md, Authentication): a short-lived,
// signed, HTTP-only cookie holds the invite token through sign-up; /welcome sends the person back to the
// accept screen afterwards. The token stays single-use; the cookie only remembers where they were going.

const NAME = 'eq_invite';
const MAX_AGE_S = 24 * 60 * 60;

function mac(token: string): string {
  const secret = process.env.INVITE_COOKIE_SECRET;
  if (!secret) throw new Error('INVITE_COOKIE_SECRET is not set (see apps/web/.env.example)');
  return createHmac('sha256', secret).update(token).digest('base64url');
}

export async function setInviteCookie(token: string): Promise<void> {
  (await cookies()).set(NAME, `${token}.${mac(token)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && !process.env.E2E_TESTING,
    path: '/',
    maxAge: MAX_AGE_S,
  });
}

export async function readInviteCookie(): Promise<string | null> {
  const raw = (await cookies()).get(NAME)?.value;
  if (!raw) return null;
  const dot = raw.lastIndexOf('.');
  if (dot <= 0) return null;
  const token = raw.slice(0, dot);
  const got = Buffer.from(raw.slice(dot + 1));
  const want = Buffer.from(mac(token));
  return got.length === want.length && timingSafeEqual(got, want) ? token : null;
}

export async function clearInviteCookie(): Promise<void> {
  (await cookies()).delete(NAME);
}
