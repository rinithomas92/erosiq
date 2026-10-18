import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';

// Auth redirects (architecture: proxy.ts). A cookie-presence check only: every protected page still
// verifies the session server-side (server/auth/session.ts), so a forged cookie gets nothing.
// TODO(technical architecture §Authentication "Invite context survives login"; Milestone 5): set the
// signed invite-context cookie on /i/[token] and route back to the accept screen after sign-in.

export function proxy(req: NextRequest) {
  if (getSessionCookie(req)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/auth';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/home/:path*', '/welcome/:path*', '/assessment/:path*', '/c/:path*', '/settings/:path*'],
};
