import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';

// Two jobs (technical architecture - mvp.md: proxy.ts; Controls "Headers").
// 1. A strict nonce-based Content-Security-Policy on every page. Next.js adds the nonce to its own scripts
//    when it sees it in the request's CSP header; 'strict-dynamic' then lets those scripts load the rest
//    (including Razorpay Checkout, which they insert at runtime).
// 2. Auth redirects for signed-in areas: a cookie-presence check only. Every protected page still verifies
//    the session server-side (server/auth/session.ts), so a forged cookie gets nothing.

// First visit: until a theme is chosen (cookie), every page sends the visitor to "Choose your vibe" first, before
// the landing page and before sign-in / sign-up. Signed-in people skip it (their theme comes from their account).
const THEME_COOKIE = 'erosiq-theme';
const NO_GATE = ['/vibe', '/design', '/admin'];

const PROTECTED = ['/home', '/welcome', '/assessment', '/c/', '/settings', '/admin', '/shield/verify', '/shield/status'];

// ErosShield: a random, httpOnly id on /shield pages only. Used solely as a keyed hash to notice many sign-ups from one browser.
const DEVICE_COOKIE = 'erosiq-did';

export function csp(nonce: string, dev: boolean, path = ''): string {
  const selfie = path === '/shield/verify/selfie';
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${selfie ? ` 'wasm-unsafe-eval'` : ''}${dev ? ` 'unsafe-eval'` : ''}`,
    // Radix and Tailwind set style attributes at runtime; styles can't run code.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://*.razorpay.com https://*.r2.cloudflarestorage.com`,
    `font-src 'self'`,
    `connect-src 'self' https://*.r2.cloudflarestorage.com https://*.razorpay.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io${dev ? ' ws:' : ''}`,
    `frame-src https://api.razorpay.com https://checkout.razorpay.com`,
    ...(selfie ? [`worker-src 'self' blob:`, `media-src 'self' blob:`] : []),
    `form-action 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (PROTECTED.some((p) => path === p.replace(/\/$/, '') || path.startsWith(p.endsWith('/') ? p : `${p}/`)) && !getSessionCookie(req)) {
    const url = req.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = `?next=${encodeURIComponent(path + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  const gated = !getSessionCookie(req) && !req.cookies.has(THEME_COOKIE) && !NO_GATE.some((p) => path === p || path.startsWith(`${p}/`));
  if (gated && req.method === 'GET') {
    const url = req.nextUrl.clone();
    url.pathname = '/vibe';
    url.search = path === '/' ? '' : `?next=${encodeURIComponent(path + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = csp(nonce, process.env.NODE_ENV !== 'production', path);
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('x-next-path', path + req.nextUrl.search);
  headers.set('content-security-policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', policy);
  if (path.startsWith('/shield') && !req.cookies.has(DEVICE_COOKIE)) {
    res.cookies.set(DEVICE_COOKIE, crypto.randomUUID(), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 365 });
  }
  // The camera is allowed on the selfie step only, never site-wide. The face model runs in a worker from our own origin.
  res.headers.set('permissions-policy', path === '/shield/verify/selfie' ? 'camera=(self), microphone=(), geolocation=()' : 'camera=(), microphone=(), geolocation=()');
  return res;
}

export const config = {
  // Pages only: skip static files, images, API routes and prefetches.
  matcher: [
    {
      source: '/((?!api/|_next/static|_next/image|brand/|favicon|icon|apple-icon|manifest|.*\\.(?:svg|png|jpg|webp|ico|txt|xml)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
