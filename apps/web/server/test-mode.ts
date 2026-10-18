import 'server-only';

/**
 * End-to-end test mode: local mail sink and no per-IP auth rate limit, so Playwright can sign up repeatedly
 * against a production build. Never active on a real deployment: Vercel always sets VERCEL_ENV.
 */
export function e2eTestMode(): boolean {
  const on = process.env.E2E_TESTING === '1';
  if (on && process.env.VERCEL_ENV) throw new Error('E2E_TESTING must never be set on a Vercel deployment');
  return on;
}
